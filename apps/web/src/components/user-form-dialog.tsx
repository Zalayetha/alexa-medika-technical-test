import {
  OFFICES,
  createUserInputSchema,
  updateUserInputSchema,
  type Office,
  type Permissions,
  type UserSummary,
} from "@alexa-medika/shared";
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from "@alexa-medika/ui";
import { AlertCircle, Loader2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { formatOfficeLabel } from "@/lib/format";
import { createUser, updateUser } from "@/lib/users-client";

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  user: UserSummary | null;
  currentUserId: string;
  onSuccess: (savedUser: UserSummary) => void;
  onUnauthorized: () => void;
}

const DEFAULT_PERMISSIONS: Permissions = {
  canViewCharts: false,
  canViewTable: false,
  canViewComponentLibrary: false,
  canManageUsers: false,
};

const PERMISSION_FIELDS: ReadonlyArray<{
  key: keyof Permissions;
  label: string;
  description: string;
}> = [
  {
    key: "canViewCharts",
    label: "View Charts",
    description: "Access KPI cards and sales analytics charts on the dashboard",
  },
  {
    key: "canViewTable",
    label: "View Table",
    description: "Access itemized sales transactions table on the dashboard",
  },
  {
    key: "canViewComponentLibrary",
    label: "View Component Library",
    description: "Access the ShadCN component showcase page",
  },
  {
    key: "canManageUsers",
    label: "Manage Users",
    description: "Create, edit, and delete dashboard accounts and permissions",
  },
];

interface UserFormContentProps {
  mode: "create" | "edit";
  user: UserSummary | null;
  currentUserId: string;
  onCancel: () => void;
  onSuccess: (savedUser: UserSummary) => void;
  onUnauthorized: () => void;
}

function UserFormContent({
  mode,
  user,
  currentUserId,
  onCancel,
  onSuccess,
  onUnauthorized,
}: UserFormContentProps) {
  const isEdit = mode === "edit" && user !== null;
  const isSelfEdit = isEdit && user.id === currentUserId;

  const [email, setEmail] = useState(isEdit ? user.email : "");
  const [password, setPassword] = useState("");
  const [permissions, setPermissions] = useState<Permissions>(
    isEdit ? { ...user.permissions } : { ...DEFAULT_PERMISSIONS },
  );
  const [offices, setOffices] = useState<Office[]>(isEdit ? [...user.offices] : []);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function togglePermission(key: keyof Permissions, checked: boolean) {
    setPermissions((current) => ({ ...current, [key]: checked }));
  }

  function toggleOffice(office: Office, checked: boolean) {
    setOffices((current) => {
      if (checked) {
        return current.includes(office) ? current : [...current, office];
      }
      return current.filter((item) => item !== office);
    });
  }

  function applyValidationIssues(
    issues: ReadonlyArray<{ path: ReadonlyArray<string | number | symbol>; message: string }>,
  ) {
    const nextErrors: { email?: string; password?: string } = {};
    for (const issue of issues) {
      const field = issue.path[0];
      if (field === "email" && !nextErrors.email) {
        nextErrors.email = issue.message;
      } else if (field === "password" && !nextErrors.password) {
        nextErrors.password = issue.message;
      }
    }
    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
    } else {
      setServerError(issues[0]?.message ?? "Please check the form fields.");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setServerError(null);

    let submitRequest: () => ReturnType<typeof createUser>;
    if (isEdit) {
      const parsed = updateUserInputSchema.safeParse({
        email,
        ...(password.length > 0 ? { password } : {}),
        permissions,
        offices,
      });
      if (!parsed.success) {
        applyValidationIssues(parsed.error.issues);
        return;
      }
      submitRequest = () => updateUser(user.id, parsed.data);
    } else {
      const parsed = createUserInputSchema.safeParse({
        email,
        password,
        permissions,
        offices,
      });
      if (!parsed.success) {
        applyValidationIssues(parsed.error.issues);
        return;
      }
      submitRequest = () => createUser(parsed.data);
    }

    setIsSubmitting(true);
    const result = await submitRequest();
    setIsSubmitting(false);

    if (!result.ok) {
      if (result.status === 401) {
        onUnauthorized();
        return;
      }
      setServerError(result.message);
      return;
    }

    onSuccess(result.data);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle>{isEdit ? "Edit User" : "Add User"}</DialogTitle>
        <DialogDescription>
          {isEdit
            ? "Update account email, optional password, menu permissions, and assigned offices."
            : "Create a new dashboard account with menu permissions and office access."}
        </DialogDescription>
      </DialogHeader>

      {serverError ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="user-form-email">Email</Label>
          <Input
            id="user-form-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@alexamedika.com"
            aria-invalid={Boolean(fieldErrors.email)}
            disabled={isSubmitting}
          />
          {fieldErrors.email ? (
            <p className="text-xs text-destructive">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="user-form-password">
            {isEdit ? "New Password (optional)" : "Password"}
          </Label>
          <Input
            id="user-form-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isEdit ? "Leave blank to keep current password" : "Minimum 8 characters"}
            aria-invalid={Boolean(fieldErrors.password)}
            disabled={isSubmitting}
          />
          {fieldErrors.password ? (
            <p className="text-xs text-destructive">{fieldErrors.password}</p>
          ) : null}
        </div>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">Permissions</legend>
          <div className="space-y-2.5 rounded-md border p-3">
            {PERMISSION_FIELDS.map((field) => {
              const checkboxId = `user-perm-${field.key}`;
              const disabled = isSubmitting || (isSelfEdit && field.key === "canManageUsers");
              return (
                <div key={field.key} className="flex items-start gap-2.5">
                  <Checkbox
                    id={checkboxId}
                    checked={permissions[field.key]}
                    disabled={disabled}
                    onCheckedChange={(checked) => togglePermission(field.key, checked === true)}
                    className="mt-0.5"
                  />
                  <div className="grid gap-0.5 leading-tight">
                    <Label
                      htmlFor={checkboxId}
                      className={disabled ? "text-muted-foreground" : "cursor-pointer"}
                    >
                      {field.label}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {isSelfEdit && field.key === "canManageUsers"
                        ? "You cannot revoke your own User Management permission."
                        : field.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">Assigned Offices</legend>
          <div className="flex flex-wrap gap-4 rounded-md border p-3">
            {OFFICES.map((office) => {
              const checkboxId = `user-office-${office}`;
              return (
                <div key={office} className="flex items-center gap-2">
                  <Checkbox
                    id={checkboxId}
                    checked={offices.includes(office)}
                    disabled={isSubmitting}
                    onCheckedChange={(checked) => toggleOffice(office, checked === true)}
                  />
                  <Label htmlFor={checkboxId} className="cursor-pointer">
                    {formatOfficeLabel(office)}
                  </Label>
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              {isEdit ? "Saving..." : "Creating..."}
            </>
          ) : isEdit ? (
            "Save Changes"
          ) : (
            "Create User"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UserFormDialog({
  open,
  onOpenChange,
  mode,
  user,
  currentUserId,
  onSuccess,
  onUnauthorized,
}: UserFormDialogProps) {
  const formKey = open ? `${mode}-${user?.id ?? "new"}` : "closed";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <UserFormContent
          key={formKey}
          mode={mode}
          user={user}
          currentUserId={currentUserId}
          onCancel={() => onOpenChange(false)}
          onSuccess={onSuccess}
          onUnauthorized={onUnauthorized}
        />
      </DialogContent>
    </Dialog>
  );
}
