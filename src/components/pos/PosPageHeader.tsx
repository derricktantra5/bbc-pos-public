import React from "react";

interface PosPageHeaderProps {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
}

export default function PosPageHeader({ title, subtitle, actions }: PosPageHeaderProps) {
    return (
        <header className="bg-bbc-primary text-white px-6 py-4 flex items-center justify-between shrink-0 shadow-md">
            <div>
                <h1 className="text-xl font-bold font-open-sauce leading-tight">{title}</h1>
                {subtitle && <p className="text-xs opacity-75 mt-0.5">{subtitle}</p>}
            </div>
            {actions && (
                <div className="flex items-center gap-2">
                    {actions}
                </div>
            )}
        </header>
    );
}
