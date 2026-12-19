import { Outlet, ScrollRestoration } from "react-router";

// Wraps every route. ScrollRestoration opens each new page at the top (or at its #hash section),
// and Back/Forward return to where the person was.
export default function RootLayout() {
    return (
        <>
            <ScrollRestoration />
            <Outlet />
        </>
    );
}
