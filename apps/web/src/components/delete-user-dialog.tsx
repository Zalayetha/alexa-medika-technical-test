import type { UserSummary } from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@alexa-medika/ui";
import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";
import { deleteUser } from "@/lib/users-client";

interface DeleteUserDialogProps {
  user: UserSummary | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onUnauthorized: () => void;
}

export function DeleteUserDialog({
  user,
  onOpenChange,
  onSuccess,
  onUnauthorized,
}: DeleteUserDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !isDeleting) {
      setError(null);
      onOpenChange(false);
    }
  }

  async function handleConfirm() {
    if (!user || isDeleting) {
      return;
    }

    setError(null);
    setIsDeleting(true);
    const result = await deleteUser(user.id);
    setIsDeleting(false);

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized();
        return;
      }
      setError(result.message);
      return;
    }

    setError(null);
    onSuccess();
  }

  return (
    <AlertDialog open={user !== null} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete User</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to permanently delete{" "}
            <span className="font-medium text-foreground">{user?.email}</span>? Their account and
            office assignments will be removed immediately and active sessions will be invalidated.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isDeleting}
            onClick={(event) => {
              event.preventDefault();
              void handleConfirm();
            }}
          >
            {isDeleting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete User"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
