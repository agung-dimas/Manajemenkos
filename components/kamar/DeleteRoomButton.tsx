"use client"

import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Trash2, Loader2 } from "lucide-react"
import { removeRoom } from "@/src/actions/kamar.action"

interface DeleteRoomButtonProps {
  roomId: string
  roomNumber: string
  variant?: "icon" | "card" | "detail"
}

export function DeleteRoomButton({
  roomId,
  roomNumber,
  variant = "icon",
}: DeleteRoomButtonProps) {
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    const confirmed = window.confirm(
      `Apakah Anda yakin ingin menghapus Kamar ${roomNumber}?\n\nPerhatian: Kamar dan data riwayat penghuni yang sudah checkout di kamar ini akan dibersihkan secara permanen.`
    )
    if (!confirmed) return

    startTransition(async () => {
      await removeRoom(roomId)
    })
  }

  if (variant === "card") {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={handleDelete}
        className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 gap-1.5 h-8"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4" />
        )}
        <span>{isPending ? "Menghapus..." : "Hapus"}</span>
      </Button>
    )
  }

  if (variant === "detail") {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={handleDelete}
        className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/50 gap-1.5"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4" />
        )}
        <span>{isPending ? "Menghapus..." : "Hapus Kamar"}</span>
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={isPending}
      onClick={handleDelete}
      className="text-red-500 hover:text-red-600"
      title={`Hapus Kamar ${roomNumber}`}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Trash2 className="h-4 w-4" />
      )}
    </Button>
  )
}
