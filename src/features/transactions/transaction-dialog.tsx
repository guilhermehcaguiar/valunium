"use client";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export function TransactionDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-auto bottom-0 left-0 max-h-[calc(100dvh-1rem)] max-w-none translate-x-0 translate-y-0 overflow-y-auto overscroll-contain rounded-t-2xl rounded-b-none p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6"
      >
        <DialogHeader className="min-h-8 justify-center pr-8">
          <DialogTitle className="text-lg">{title}</DialogTitle>
        </DialogHeader>
        <DialogClose
          render={
            <Button type="button" variant="ghost" size="icon" className="absolute top-3 right-3" />
          }
        >
          <X />
          <span className="sr-only">Fechar</span>
        </DialogClose>
        {children}
      </DialogContent>
    </Dialog>
  );
}
