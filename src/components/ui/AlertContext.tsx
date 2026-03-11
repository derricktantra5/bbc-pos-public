"use client";

import { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, X } from "lucide-react";

type AlertType = "info" | "success" | "warning" | "error";

interface AlertOptions {
    title?: string;
    type?: AlertType;
}

interface ConfirmOptions {
    title?: string;
    confirmText?: string;
    cancelText?: string;
    destructive?: boolean;
}

interface AlertState {
    isOpen: boolean;
    message: string;
    options: AlertOptions;
    resolve: (value: boolean) => void;
    isConfirm: boolean;
    confirmOptions?: ConfirmOptions;
}

interface AlertContextType {
    showAlert: (message: string, options?: AlertOptions) => Promise<boolean>;
    showConfirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export function AlertProvider({ children }: { children: ReactNode }) {
    const [alertState, setAlertState] = useState<AlertState | null>(null);

    const showAlert = useCallback((message: string, options?: AlertOptions) => {
        return new Promise<boolean>((resolve) => {
            setAlertState({
                isOpen: true,
                message,
                options: options || { type: "info" },
                resolve,
                isConfirm: false,
            });
        });
    }, []);

    const showConfirm = useCallback((message: string, options?: ConfirmOptions) => {
        return new Promise<boolean>((resolve) => {
            setAlertState({
                isOpen: true,
                message,
                options: { type: "warning" },
                resolve,
                isConfirm: true,
                confirmOptions: options || { destructive: false },
            });
        });
    }, []);

    const handleClose = (value: boolean) => {
        if (alertState) {
            alertState.resolve(value);
            setAlertState(null);
        }
    };

    return (
        <AlertContext.Provider value={{ showAlert, showConfirm }}>
            {children}

            {alertState?.isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                {alertState.isConfirm ? (
                                    <HelpCircle className="w-5 h-5 text-bbc-primary" />
                                ) : alertState.options.type === "error" ? (
                                    <AlertCircle className="w-5 h-5 text-red-500" />
                                ) : alertState.options.type === "success" ? (
                                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                                ) : (
                                    <AlertCircle className="w-5 h-5 text-bbc-primary" />
                                )}
                                {alertState.isConfirm ? (alertState.confirmOptions?.title || "Confirmation") : (alertState.options.title || "Notification")}
                            </h3>
                            {!alertState.isConfirm && (
                                <button onClick={() => handleClose(true)} className="text-gray-400 hover:text-gray-600">
                                    <X className="w-5 h-5" />
                                </button>
                            )}
                        </div>

                        {/* Body */}
                        <div className="p-6">
                            <p className="text-gray-600 text-sm font-medium">{alertState.message}</p>
                        </div>

                        {/* Footer */}
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-3 justify-end">
                            {alertState.isConfirm ? (
                                <>
                                    <button
                                        onClick={() => handleClose(false)}
                                        className="px-4 py-2 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-200"
                                    >
                                        {alertState.confirmOptions?.cancelText || "Cancel"}
                                    </button>
                                    <button
                                        onClick={() => handleClose(true)}
                                        className={`px-4 py-2 text-sm font-bold text-white rounded-lg focus:outline-none focus:ring-2 ${alertState.confirmOptions?.destructive
                                                ? "bg-red-500 hover:bg-red-600 focus:ring-red-500"
                                                : "bg-bbc-primary hover:bg-bbc-primary/90 focus:ring-bbc-primary"
                                            }`}
                                    >
                                        {alertState.confirmOptions?.confirmText || "Confirm"}
                                    </button>
                                </>
                            ) : (
                                <button
                                    onClick={() => handleClose(true)}
                                    className="px-6 py-2 text-sm font-bold text-white bg-bbc-primary hover:bg-bbc-primary/90 rounded-lg focus:outline-none focus:ring-2 focus:ring-bbc-primary"
                                >
                                    OK
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </AlertContext.Provider>
    );
}

export const useAlert = () => {
    const context = useContext(AlertContext);
    if (context === undefined) {
        throw new Error("useAlert must be used within an AlertProvider");
    }
    return context;
};
