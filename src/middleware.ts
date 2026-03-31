import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
    function middleware(req) {
        const { pathname } = req.nextUrl;
        const role = req.nextauth.token?.role as string | undefined;

        // BARISTA trying to access backoffice — redirect to POS
        if (role === "BARISTA" && !pathname.startsWith("/pos") && !pathname.startsWith("/api") && !pathname.startsWith("/login")) {
            return NextResponse.redirect(new URL("/pos", req.url));
        }

        return NextResponse.next();
    },
    {
        callbacks: {
            // Token must exist for protected routes
            authorized: ({ token, req }) => {
                const { pathname } = req.nextUrl;

                // Public routes — always allow
                if (
                    pathname.startsWith("/login") ||
                    pathname.startsWith("/api/auth") ||
                    pathname.startsWith("/_next") ||
                    pathname.startsWith("/assets") ||
                    pathname === "/favicon.ico"
                ) {
                    return true;
                }

                // All other routes require a valid token
                return !!token;
            },
        },
    }
);

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|assets|icons|icon-|apple-icon).*)",
    ],
};
