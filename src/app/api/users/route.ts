export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

// GET /api/users — list all users (OWNER only)
export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== "OWNER") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
            createdAt: true,
            employee: { select: { id: true, name: true } },
        },
    });

    return NextResponse.json(users);
}

// POST /api/users — create user (OWNER only)
export async function POST(request: Request) {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== "OWNER") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { username, password, role, employeeId } = body;

    if (!username || !password || !role) {
        return NextResponse.json({ error: "username, password, and role are required" }, { status: 400 });
    }
    if (!["OWNER", "BARISTA"].includes(role)) {
        return NextResponse.json({ error: "role must be OWNER or BARISTA" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
        return NextResponse.json({ error: "Username already taken" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        data: {
            username,
            passwordHash,
            role,
            employeeId: employeeId || null,
        },
        select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
            createdAt: true,
            employee: { select: { id: true, name: true } },
        },
    });

    return NextResponse.json(user, { status: 201 });
}
