import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
    providers: [
        CredentialsProvider({
            name: "credentials",
            credentials: {
                username: { label: "Username", type: "text" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                if (!credentials?.password) return null;

                // PIN-only mode (barista): look up employee by plain-text PIN
                if (!credentials.username || credentials.username === "__pin__") {
                    const employee = await prisma.employee.findFirst({
                        where: { pin: credentials.password },
                        include: {
                            users: {
                                where: { role: "BARISTA", isActive: true },
                                take: 1,
                            },
                        },
                    });
                    if (!employee || employee.users.length === 0) return null;
                    const user = employee.users[0];
                    return {
                        id: user.id,
                        name: employee.name,
                        username: user.username,
                        role: user.role,
                        employeeId: employee.id,
                    };
                }

                // Username + password mode (owner / manager)
                const user = await prisma.user.findUnique({
                    where: { username: credentials.username },
                    include: { employee: { select: { name: true } } },
                });

                if (!user || !user.isActive) return null;

                const valid = await bcrypt.compare(credentials.password, user.passwordHash);
                if (!valid) return null;

                return {
                    id: user.id,
                    name: user.employee?.name || user.username,
                    username: user.username,
                    role: user.role,
                    employeeId: user.employeeId,
                };
            },
        }),
    ],
    session: { strategy: "jwt", maxAge: 8 * 60 * 60 }, // 8h — one shift
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.username = user.username;
                token.role = user.role;
                token.employeeId = user.employeeId;
            }
            return token;
        },
        async session({ session, token }) {
            session.user.id = token.id;
            session.user.username = token.username;
            session.user.role = token.role;
            session.user.employeeId = token.employeeId;
            return session;
        },
    },
    pages: {
        signIn: "/login",
    },
    secret: process.env.NEXTAUTH_SECRET,
};
