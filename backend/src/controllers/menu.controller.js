import prisma from "../config/prisma.js";
import { apiError } from "../utils/apiError.js";
import { apiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { MEAL_TYPES } from "../utils/constants.js";
import { isValidDateStr, toDateOnly, todayIST } from "../utils/date.js";
import { parseId } from "../utils/parse.js";

const buildItems = (items) =>
    items.map((item) => {
        if (!item || typeof item.name !== "string" || item.name.trim() === "") {
            throw new apiError(400, "Every menu item needs a name");
        }
        const calories = item.calories === undefined || item.calories === null || item.calories === ""
            ? null
            : Number.parseInt(item.calories, 10);
        if (calories !== null && (!Number.isFinite(calories) || calories < 0)) {
            throw new apiError(400, `Invalid calories for '${item.name}'`);
        }
        return {
            name: item.name.trim(),
            category: item.category || "VEG",
            calories,
            allergens: Array.isArray(item.allergens) ? item.allergens.map(String) : [],
            isSpecial: Boolean(item.isSpecial)
        };
    });

// 1. Create or update the daily menu (MANAGER - enforced by the route)
export const setMenu = asyncHandler(async (req, res) => {
    const { date, mealType, title, description, items } = req.body;

    if (!isValidDateStr(date)) throw new apiError(400, "date must be in YYYY-MM-DD format");
    if (!MEAL_TYPES.includes(mealType)) {
        throw new apiError(400, `mealType must be one of ${MEAL_TYPES.join(", ")}`);
    }
    if (!Array.isArray(items) || items.length === 0) {
        throw new apiError(400, "items must be a non-empty array");
    }

    const menuDate = toDateOnly(date);
    const builtItems = buildItems(items);

    const menu = await prisma.menu.upsert({
        where: { date_mealType: { date: menuDate, mealType } },
        update: { title, description, items: { deleteMany: {}, create: builtItems } },
        create: { date: menuDate, mealType, title, description, items: { create: builtItems } },
        include: { items: true }
    });

    return res.status(200).json(new apiResponse(200, menu, "Menu saved successfully"));
});

// 2. Menu for a date, with average dish ratings
export const getMenuByDate = asyncHandler(async (req, res) => {
    const date = req.query.date || todayIST();
    if (!isValidDateStr(date)) throw new apiError(400, "date must be in YYYY-MM-DD format");

    const menus = await prisma.menu.findMany({
        where: { date: toDateOnly(date) },
        include: { items: { include: { ratings: { select: { rating: true, comment: true } } } } }
    });

    const formatted = menus.map((m) => ({
        id: m.id,
        date: m.date,
        mealType: m.mealType,
        title: m.title,
        description: m.description,
        items: m.items.map((item) => {
            const ratingsCount = item.ratings.length;
            const avgRating =
                ratingsCount > 0
                    ? Number((item.ratings.reduce((acc, r) => acc + r.rating, 0) / ratingsCount).toFixed(1))
                    : null;
            return {
                id: item.id,
                name: item.name,
                category: item.category,
                calories: item.calories,
                allergens: item.allergens,
                isSpecial: item.isSpecial,
                avgRating,
                ratingsCount
            };
        })
    }));

    return res.status(200).json(new apiResponse(200, formatted, "Menu fetched successfully"));
});

// 2b. Clear a daily menu's dishes without removing linked attendance or wastage records (MANAGER)
export const clearMenu = asyncHandler(async (req, res) => {
    const date = req.query.date || req.body?.date;
    const mealType = req.query.mealType || req.body?.mealType;
    const specialsOnly = String(req.query.specialsOnly ?? req.body?.specialsOnly ?? "false") === "true";

    if (!isValidDateStr(date)) throw new apiError(400, "date must be in YYYY-MM-DD format");
    if (!MEAL_TYPES.includes(mealType)) {
        throw new apiError(400, `mealType must be one of ${MEAL_TYPES.join(", ")}`);
    }

    const menu = await prisma.menu.findUnique({
        where: { date_mealType: { date: toDateOnly(date), mealType } },
        include: { items: { select: { id: true, isSpecial: true } } }
    });

    if (!menu) {
        return res.status(200).json(new apiResponse(200, { removedCount: 0, specialsOnly }, "No menu to clear"));
    }

    const where = specialsOnly ? { menuId: menu.id, isSpecial: true } : { menuId: menu.id };
    const result = await prisma.menuItem.deleteMany({ where });

    if (!specialsOnly) {
        await prisma.menu.update({
            where: { id: menu.id },
            data: { title: null, description: null }
        });
    }

    const message = specialsOnly
        ? result.count > 0
            ? `Removed ${result.count} special dish${result.count === 1 ? "" : "es"}`
            : "No special dishes to remove"
        : "Menu cleared successfully";

    return res.status(200).json(new apiResponse(200, { removedCount: result.count, specialsOnly }, message));
});

// 2c. Remove a single dish (regular or special) from a daily menu (MANAGER)
export const removeMenuItem = asyncHandler(async (req, res) => {
    const itemId = parseId(req.params.itemId, "itemId");

    const existing = await prisma.menuItem.findUnique({ where: { id: itemId } });
    if (!existing) throw new apiError(404, "Menu dish not found");

    await prisma.menuItem.delete({ where: { id: itemId } });

    return res.status(200).json(new apiResponse(200, { id: itemId, menuId: existing.menuId }, "Dish removed successfully"));
});

// 3. Rate a dish (STUDENT)
export const rateDish = asyncHandler(async (req, res) => {
    const menuItemId = parseId(req.body.menuItemId, "menuItemId");
    const rating = Number(req.body.rating);
    const { comment } = req.body;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new apiError(400, "rating must be a whole number between 1 and 5");
    }
    if (comment !== undefined && comment !== null && (typeof comment !== "string" || comment.length > 500)) {
        throw new apiError(400, "comment must be text of at most 500 characters");
    }

    const userId = req.user.id;
    const dishRating = await prisma.dishRating.upsert({
        where: { userId_menuItemId: { userId, menuItemId } },
        update: { rating, comment },
        create: { userId, menuItemId, rating, comment }
    });

    return res.status(200).json(new apiResponse(200, dishRating, "Thank you for your rating!"));
});

// 4. Create the weekly special poll (MANAGER - enforced by the route)
export const createPoll = asyncHandler(async (req, res) => {
    const { weekStartDate, title, description, dishOptions } = req.body;

    if (!isValidDateStr(weekStartDate)) throw new apiError(400, "weekStartDate must be in YYYY-MM-DD format");
    if (typeof title !== "string" || title.trim() === "") throw new apiError(400, "title is required");
    if (!Array.isArray(dishOptions)) throw new apiError(400, "dishOptions must be an array");

    const names = [...new Set(dishOptions.map((n) => (typeof n === "string" ? n.trim() : "")).filter(Boolean))];
    if (names.length < 2) throw new apiError(400, "Provide at least two different dish options");

    const poll = await prisma.$transaction(async (tx) => {
        await tx.weeklySpecialPoll.updateMany({ where: { isActive: true }, data: { isActive: false } });
        return tx.weeklySpecialPoll.create({
            data: {
                weekStartDate: toDateOnly(weekStartDate),
                title: title.trim(),
                description,
                isActive: true,
                options: { create: names.map((dishName) => ({ dishName })) }
            },
            include: { options: true }
        });
    });

    return res.status(201).json(new apiResponse(201, poll, "Weekly special poll launched"));
});

// 5. Active poll with live results
export const getActivePoll = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const poll = await prisma.weeklySpecialPoll.findFirst({
        where: { isActive: true },
        include: { options: { include: { votes: true } } },
        orderBy: { createdAt: "desc" }
    });

    if (!poll) {
        return res.status(200).json(new apiResponse(200, null, "No active poll at the moment"));
    }

    let userVotedOptionId = null;
    const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes.length, 0);

    const options = poll.options.map((opt) => {
        if (opt.votes.some((v) => v.userId === userId)) userVotedOptionId = opt.id;
        const voteCount = opt.votes.length;
        return {
            id: opt.id,
            dishName: opt.dishName,
            voteCount,
            percentage: totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0
        };
    });
    options.sort((a, b) => b.voteCount - a.voteCount);

    return res.status(200).json(
        new apiResponse(
            200,
            {
                id: poll.id,
                title: poll.title,
                description: poll.description,
                weekStartDate: poll.weekStartDate,
                isActive: poll.isActive,
                totalVotes,
                options,
                userVotedOptionId
            },
            "Active poll fetched"
        )
    );
});

// 6. Cast or change a vote (STUDENT)
export const castVote = asyncHandler(async (req, res) => {
    const optionId = parseId(req.body.optionId, "optionId");
    const userId = req.user.id;

    const option = await prisma.pollOption.findUnique({
        where: { id: optionId },
        include: { poll: true }
    });
    if (!option || !option.poll.isActive) {
        throw new apiError(404, "Invalid or inactive poll option");
    }

    // Replace any earlier vote in the same poll atomically.
    const vote = await prisma.$transaction(async (tx) => {
        const existing = await tx.pollVote.findFirst({
            where: { userId, option: { pollId: option.pollId } }
        });
        if (existing) await tx.pollVote.delete({ where: { id: existing.id } });
        return tx.pollVote.create({ data: { userId, optionId } });
    });

    return res.status(200).json(new apiResponse(200, vote, "Vote recorded successfully"));
});

// 7. Close a poll without deleting its history or votes (MANAGER)
export const closePoll = asyncHandler(async (req, res) => {
    const pollId = parseId(req.params.pollId, "pollId");

    const existing = await prisma.weeklySpecialPoll.findUnique({ where: { id: pollId } });
    if (!existing) throw new apiError(404, "Poll not found");

    const poll = await prisma.weeklySpecialPoll.update({
        where: { id: pollId },
        data: { isActive: false }
    });

    return res.status(200).json(new apiResponse(200, poll, "Poll closed successfully"));
});

// 8. Permanently delete a poll; cascades to PollOption and PollVote (MANAGER)
export const deletePoll = asyncHandler(async (req, res) => {
    const pollId = parseId(req.params.pollId, "pollId");

    const existing = await prisma.weeklySpecialPoll.findUnique({ where: { id: pollId } });
    if (!existing) throw new apiError(404, "Poll not found");

    await prisma.weeklySpecialPoll.delete({ where: { id: pollId } });

    return res.status(200).json(new apiResponse(200, { id: pollId }, "Poll deleted successfully"));
});
