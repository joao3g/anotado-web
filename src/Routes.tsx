import { createBrowserRouter, redirect } from "react-router";
import LoginPage from "./pages/Login";
import IncomesPage from "./pages/Incomes";
import ExpensesPage from "./pages/Expenses";
import CategoriesPage from "./pages/Categories";
import RecurrencesPage from "./pages/Recurrences";
import CardsPage from "./pages/Cards";
import InvoiceCheckPage from "./pages/InvoiceCheck";
import Dashboard from "./pages/Dashboard";
import ComponentsPage from "./pages/Components";
import RegisterPage from "./pages/Register";
import ForgotPasswordPage from "./pages/ForgotPassword";
import ResetPasswordPage from "./pages/ResetPassword";
import VerifyEmailPage from "./pages/VerifyEmail";
import OnboardingPage from "./pages/Onboarding";
import SettingsPage from "./pages/settings/Settings";
import ProfileTab from "./pages/settings/ProfileTab";
import FamilyTab from "./pages/settings/FamilyTab";
import SecurityTab from "./pages/settings/SecurityTab";
import AppLayout from "./layouts/AppLayout";
import RootLayout from "./layouts/RootLayout";
import RouteErrorPage from "./pages/RouteError";
import { authMiddleware } from "./loaders/auth";
import { categoriesLoader } from "./loaders/categories";
import { cardsLoader } from "./loaders/cards";
import { queryClient } from "./queryClient";

// Re-exported: many files import queryClient from here.
export { queryClient };

export const router = createBrowserRouter([
    {
        // Root of every route: opens each page at the top, and shows a friendly page for unknown
        // addresses (404) and for errors that no route below handles.
        element: <RootLayout />,
        errorElement: <RouteErrorPage />,
        children: [
            {
                // Public landing page. Lazy: its code is a separate chunk, so people who use the app never download it.
                path: "/",
                loader: () => {
                    if (localStorage.getItem("token")) throw redirect("/dashboard")
                },
                lazy: async () => ({ Component: (await import("./pages/Landing")).default }),
                // While the landing chunk downloads on a first visit: the hero's teal, instead of a blank white page.
                hydrateFallbackElement: <div className="min-h-screen bg-hero" />,
            },
            {
                // Public privacy policy: no loader, so it opens for everyone, logged in or not.
                path: "/privacidade",
                lazy: async () => ({ Component: (await import("./pages/Privacy")).default }),
            },
            {
                path: "/login",
                element: <LoginPage />,
                loader: () => {
                    if (localStorage.getItem("token")) throw redirect("/dashboard")
                },
            },
            {
                path: "/register",
                element: <RegisterPage />,
                loader: () => {
                    if (localStorage.getItem("token")) throw redirect("/dashboard")
                },
            },
            {
                path: "/forgot-password",
                element: <ForgotPasswordPage />,
                loader: () => {
                    if (localStorage.getItem("token")) throw redirect("/dashboard")
                },
            },
            {
                // Opened from the reset email. No redirect when logged in: the link may be opened on a logged-in phone.
                path: "/reset-password",
                element: <ResetPasswordPage />,
            },
            {
                // Opened from the sign-up email. No redirect when logged in, same reason as above.
                path: "/verify-email",
                element: <VerifyEmailPage />,
            },
            {
                // Logged in, but without a family yet
                path: "/onboarding",
                element: <OnboardingPage />,
                loader: authMiddleware,
            },
            {
                path: "/error",
                element: <RouteErrorPage />
            },
            {
                path: "/components",
                element: <ComponentsPage />,
            },
            {
                loader: authMiddleware,
                element: <AppLayout />,
                children: [
                    {
                        loader: authMiddleware,
                        element: <Dashboard />,
                        path: "/dashboard"
                    },
                    {
                        loader: authMiddleware,
                        path: "/incomes",
                        element: <IncomesPage />,
                    },
                    {
                        loader: authMiddleware,
                        path: "/expenses",
                        element: <ExpensesPage />,
                    },
                    {
                        loader: authMiddleware,
                        path: "/recurrences",
                        element: <RecurrencesPage />,
                    },
                    {
                        loader: cardsLoader(queryClient),
                        path: "/cards",
                        element: <CardsPage />,
                    },
                    {
                        loader: cardsLoader(queryClient),
                        path: "/cards/:id/invoice-check",
                        element: <InvoiceCheckPage />,
                    },
                    {
                        loader: categoriesLoader(queryClient),
                        path: "/categories",
                        element: <CategoriesPage />,
                    },
                    {
                        loader: authMiddleware,
                        path: "/settings",
                        element: <SettingsPage />,
                        children: [
                            { index: true, loader: () => redirect("/settings/profile") },
                            { path: "profile", element: <ProfileTab /> },
                            { path: "family", element: <FamilyTab /> },
                            { path: "security", element: <SecurityTab /> },
                        ],
                    },
                ],
            },
        ],
    },
]);