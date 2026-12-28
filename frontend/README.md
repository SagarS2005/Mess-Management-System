# SmartMess frontend

React 19 + Vite + Tailwind v4 client for the mess management API.

```bash
npm install
npm run dev     # http://localhost:5173, expects the backend on :5000
npm run build
npm run lint
```

## Layout

| Folder | Holds |
| --- | --- |
| `src/api` | axios client and the `useApi` GET hook |
| `src/context` | auth, theme, toast messages |
| `src/components` | shared UI (`ui.jsx`), app shell, scanner, bill table |
| `src/pages` | one file per screen; `App.jsx` maps roles to pages |
| `src/lib` | meal schedule, rates, formatting |

`src/lib/meals.js` copies the cutoff times and rates from the backend controllers. Change both together.
Colours are tokens in `src/index.css`; dark mode only redefines the tokens.
