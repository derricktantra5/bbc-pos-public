import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

// PATCH /api/users/:id — update user (toggle active, change password) — OWNER only
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== "OWNER") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { isActive, password } = body;

    const data: Record<string, unknown> = {};
    if (typeof isActive === "boolean") data.isActive = isActive;
    if (password) data.passwordHash = await bcrypt.hash(password, 10);

    if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const user = await prisma.user.update({
        where: { id: params.id },
        data,
        select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
        },
    });

    return NextResponse.json(user);
}

// DELETE /api/users/:id — hard delete (OWNER only, cannot delete self)
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== "OWNER") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const requestingUserId = session.user?.id;
    if (params.id === requestingUserId) {
        return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
    }

    await prisma.user.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
}
