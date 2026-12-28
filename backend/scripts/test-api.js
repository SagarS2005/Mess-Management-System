// End-to-end verification of all 4 roles: MANAGER, STUDENT, WARDEN, ACCOUNTS
import http from "node:http";

const BASE = "/api/v1";

function req(method, path, body, token, isBinary = false) {
    return new Promise((resolve) => {
        const data = body ? JSON.stringify(body) : null;
        const opts = {
            hostname: "localhost",
            port: 5000,
            path: path.startsWith("/api/") ? path : BASE + path,
            method,
            headers: {
                ...(data && { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }),
                ...(token && { Authorization: `Bearer ${token}` })
            }
        };
        const r = http.request(opts, (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                const buf = Buffer.concat(chunks);
                if (isBinary) {
                    return resolve({ status: res.statusCode, headers: res.headers, body: buf });
                }
                const raw = buf.toString("utf8");
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(raw) });
                } catch {
                    resolve({ status: res.statusCode, body: raw });
                }
            });
        });
        r.on("error", (e) => resolve({ status: 0, body: e.message }));
        if (data) r.write(data);
        r.end();
    });
}

let passed = 0;
let failed = 0;
function check(label, res, expectedStatus = 200, extraAssert = null) {
    const okStatus = res.status === expectedStatus;
    const okExtra = extraAssert ? Boolean(extraAssert(res)) : true;
    const ok = okStatus && okExtra;
    console.log(`${ok ? "PASS" : "FAIL"} [${res.status}] ${label}`);
    if (!ok) {
        console.log("  detail:", typeof res.body === "string" ? res.body.slice(0, 250) : JSON.stringify(res.body).slice(0, 250));
    }
    if (ok) passed++;
    else failed++;
    return ok;
}

async function run() {
    console.log("\n=== 4-Role Full Feature Verification ===\n");

    const istDate = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const month = Number(istDate.slice(5, 7));
    const year = Number(istDate.slice(0, 4));

    // 0. Health check
    check("System Health", await req("GET", "/api/health"), 200, (r) => r.body?.success === true);

    // 1. Ensure demo STUDENT + log in all 4 roles
    let stuRes = await req("POST", "/auth/login", { email: "student@mess.edu", password: "Student@123" });
    if (stuRes.status !== 200) {
        stuRes = await req("POST", "/auth/register", {
            name: "Demo Student",
            email: "student@mess.edu",
            password: "Student@123",
            roomNo: "B-204"
        });
    }
    check("STUDENT auth", stuRes, stuRes.body?.statusCode === 201 ? 201 : 200, (r) => r.body?.data?.user?.role === "STUDENT");
    const stuToken = stuRes.body?.data?.token;

    const mgrRes = await req("POST", "/auth/login", { email: "manager@mess.edu", password: "Manager@123" });
    check("MANAGER login", mgrRes, 200, (r) => r.body?.data?.user?.role === "MANAGER");
    const mgrToken = mgrRes.body?.data?.token;

    const wrdRes = await req("POST", "/auth/login", { email: "warden@mess.edu", password: "Warden@123" });
    check("WARDEN login", wrdRes, 200, (r) => r.body?.data?.user?.role === "WARDEN");
    const wrdToken = wrdRes.body?.data?.token;

    const accRes = await req("POST", "/auth/login", { email: "accounts@mess.edu", password: "Accounts@123" });
    check("ACCOUNTS login", accRes, 200, (r) => r.body?.data?.user?.role === "ACCOUNTS");
    const accToken = accRes.body?.data?.token;

    // Negative RBAC check: student cannot publish menu or generate bills
    check("RBAC blocks STUDENT from Manager menu route", await req("POST", "/menu/daily", { date: istDate, mealType: "LUNCH", items: [{ name: "X" }] }, stuToken), 403);
    check("RBAC blocks MANAGER from Accounts billing route", await req("POST", "/billing/generate-monthly", { month, year }, mgrToken), 403);

    // 2. MANAGER FEATURES
    const setMenu = await req("POST", "/menu/daily", {
        date: istDate,
        mealType: "LUNCH",
        title: "Afternoon Special Thali",
        items: [
            { name: "Paneer Butter Masala", category: "VEG", calories: 420, allergens: ["Dairy"], isSpecial: true },
            { name: "Jeera Rice", category: "VEG", calories: 310, allergens: [], isSpecial: false }
        ]
    }, mgrToken);
    check("MANAGER publish daily menu", setMenu, 200);

    const createPoll = await req("POST", "/menu/poll/create", {
        weekStartDate: tomorrow,
        title: "Sunday Special Feast Vote",
        description: "Choose this weekend's special dish!",
        dishOptions: ["Paneer Butter Masala & Naan", "Chicken Biryani Special", "Chole Bhature"]
    }, mgrToken);
    check("MANAGER create special dish poll", createPoll, 201);

    const recordWaste = await req("POST", "/wastage/record", {
        date: istDate,
        mealType: "LUNCH",
        preparedKg: 45,
        consumedKg: 41.5,
        remarks: "Good turnout"
    }, mgrToken);
    check("MANAGER record food wastage", recordWaste, 200);

    check("MANAGER view wastage analytics", await req("GET", "/wastage/analytics?days=14", null, mgrToken), 200);
    check("MANAGER view AI demand forecast", await req("GET", `/wastage/forecast?targetDate=${istDate}&mealType=LUNCH`, null, mgrToken), 200);
    check("MANAGER view headcount", await req("GET", `/attendance/headcount?date=${istDate}&mealType=LUNCH`, null, mgrToken), 200);

    // 3. STUDENT FEATURES
    const getMenu = await req("GET", `/menu/daily?date=${istDate}`, null, stuToken);
    check("STUDENT view today's menu", getMenu, 200, (r) => Array.isArray(r.body?.data) && r.body.data.length > 0);
    const dishId = getMenu.body?.data?.[0]?.items?.[0]?.id;
    if (dishId) {
        check("STUDENT rate dish", await req("POST", "/menu/rate-dish", { menuItemId: dishId, rating: 5, comment: "Delicious" }, stuToken), 200);
    }

    check("STUDENT opt-in tomorrow lunch", await req("POST", "/attendance/opt-status", { date: tomorrow, mealType: "LUNCH", status: "OPTED_IN" }, stuToken), 200);
    check("STUDENT opt-out tomorrow dinner", await req("POST", "/attendance/opt-status", { date: tomorrow, mealType: "DINNER", status: "OPTED_OUT" }, stuToken), 200);
    check("STUDENT view attendance history", await req("GET", "/attendance/my-history", null, stuToken), 200);

    // Determine an active serving meal in IST (or skip active-window scan during 00:00-07:30)
    const schedRes = await req("GET", "/attendance/schedule", null, stuToken);
    check("GET /attendance/schedule", schedRes, 200);
    const activeServingMeal = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"].find((m) => {
        const info = schedRes.body?.data?.meals?.[m];
        return info && info.isWindowStarted && !info.isWindowPassed;
    });
    const upcomingMeal = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"].find((m) => {
        const info = schedRes.body?.data?.meals?.[m];
        return info && !info.isWindowStarted;
    });

    // Negative check: scanning a meal BEFORE its serving window starts is blocked (400)
    if (upcomingMeal) {
        const earlyQr = await req("GET", `/attendance/my-qr?mealType=${upcomingMeal}`, null, stuToken);
        check(`STUDENT generate ${upcomingMeal} QR pass`, earlyQr, 200, (r) => Boolean(r.body?.data?.token));
        if (earlyQr.body?.data?.token) {
            const earlyScan = await req("POST", "/attendance/check-in", { token: earlyQr.body.data.token, mealTypeOverride: upcomingMeal }, mgrToken);
            check(`MANAGER early ${upcomingMeal} check-in blocked before serving starts (400)`, earlyScan, 400);
        }
    }

    const qrRes = await req("GET", "/attendance/my-qr", null, stuToken);
    check("STUDENT generate active QR pass", qrRes, 200, (r) => Boolean(r.body?.data?.token));
    const qrToken = qrRes.body?.data?.token;

    // MANAGER scans student's active serving QR pass (using an isolated temp student so Demo Student stays untouched)
    const tempEmail = `qr_smoke_${Date.now()}@test.com`;
    const tempReg = await req("POST", "/auth/register", { name: "QR Smoke", email: tempEmail, password: "Password@123", roomNo: "T-01" });
    const tempToken = tempReg.body?.data?.token;
    if (activeServingMeal && tempToken) {
        const tempQr = await req("GET", `/attendance/my-qr?mealType=${activeServingMeal}`, null, tempToken);
        const scan1 = await req("POST", "/attendance/check-in", { token: tempQr.body?.data?.token, mealTypeOverride: activeServingMeal }, mgrToken);
        check(`MANAGER scan active ${activeServingMeal} QR pass`, scan1, 200);
        const scan2 = await req("POST", "/attendance/check-in", { token: tempQr.body?.data?.token, mealTypeOverride: activeServingMeal }, mgrToken);
        check("MANAGER duplicate QR entry blocked (409)", scan2, 409);
    } else if (qrToken) {
        const scan1 = await req("POST", "/attendance/check-in", { token: qrToken }, mgrToken);
        check("MANAGER early off-hours QR scan blocked (400)", scan1, 400);
    }

    const activePoll = await req("GET", "/menu/poll/active", null, stuToken);
    check("STUDENT fetch active poll", activePoll, 200);
    const optId = activePoll.body?.data?.options?.[0]?.id;
    if (optId) {
        check("STUDENT vote in poll", await req("POST", "/menu/poll/vote", { optionId: optId }, stuToken), 200);
    }
    check("MANAGER view poll voting results", await req("GET", "/menu/poll/active", null, mgrToken), 200, (r) => r.body?.data?.totalVotes >= 1);

    const compRes = await req("POST", "/complaints/submit", {
        category: "HYGIENE",
        title: "Water cooler needs cleaning",
        description: "Water cooler near counter 2 needs descaling."
    }, stuToken);
    check("STUDENT submit complaint", compRes, 201);
    const compId = compRes.body?.data?.id;
    check("STUDENT view own complaints", await req("GET", "/complaints/my", null, stuToken), 200);

    const leaveStart = new Date(Date.now() + 5 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const leaveEnd = new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const leaveRes = await req("POST", "/billing/leave", { startDate: leaveStart, endDate: leaveEnd, reason: "Family event" }, stuToken);
    check("STUDENT apply leave rebate", leaveRes, 201);
    const leaveId = leaveRes.body?.data?.id;
    check("STUDENT view own leaves", await req("GET", "/billing/leaves/my", null, stuToken), 200);

    // 4. WARDEN FEATURES
    check("WARDEN view all complaints", await req("GET", "/complaints/all", null, wrdToken), 200);
    if (compId) {
        check("WARDEN resolve complaint", await req("PATCH", `/complaints/${compId}/status`, { status: "RESOLVED", wardenRemark: "Cleaned and sanitized" }, wrdToken), 200);
    }
    check("WARDEN view all leaves", await req("GET", "/billing/leaves/all", null, wrdToken), 200);
    if (leaveId) {
        check("WARDEN approve leave request", await req("PATCH", `/billing/leave/${leaveId}/review`, { status: "APPROVED" }, wrdToken), 200);
    }
    check("WARDEN view students list", await req("GET", "/users/students", null, wrdToken), 200);

    // 5. ACCOUNTS FEATURES (+ Student Bill & PDF)
    const genRes = await req("POST", "/billing/generate-monthly", { month, year }, accToken);
    check("ACCOUNTS generate monthly bills", genRes, 200);
    const allBills = await req("GET", "/billing/all", null, accToken);
    check("ACCOUNTS view billing ledger", allBills, 200, (r) => Array.isArray(r.body?.data));

    const stuBill = await req("GET", `/billing/my-bill?month=${month}&year=${year}`, null, stuToken);
    check("STUDENT view monthly bill", stuBill, 200);
    const billId = stuBill.body?.data?.id || allBills.body?.data?.[0]?.id;
    if (billId) {
        const pdfRes = await req("GET", `/billing/invoice/${billId}`, null, accToken, true);
        check("ACCOUNTS download PDF invoice", pdfRes, 200, (r) => r.body.slice(0, 4).toString() === "%PDF");
    }

    console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===\n`);
    if (failed > 0) process.exitCode = 1;
}

run().catch((e) => {
    console.error(e);
    process.exit(1);
});
