import { useId } from "react";
import { useTranslation } from "react-i18next";

import { Field, FieldLabel } from "@/components/ui/field.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  onSelectValue,
} from "@/components/ui/select.tsx";
import { ROLES } from "@shared/roles.ts";

import type { Role } from "@shared/roles.ts";

/** Props of {@link RoleField}. */
export interface IRoleFieldProps {
  readonly value: Role;
  readonly onChange: (role: Role) => void;
}

/** Picks an account's role (MASTERPLAN 4.5), least privileged first. */
export function RoleField({
  value,
  onChange,
}: IRoleFieldProps): React.JSX.Element {
  const { t } = useTranslation();
  const id = useId();
  const items = ROLES.map((role) => ({
    value: role,
    label: t(`common:role.${role}`),
  }));
  return (
    <Field>
      <FieldLabel
        id={`${id}-label`}
        htmlFor={`${id}-trigger`}
      >
        {t("app:users.role")}
      </FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={onSelectValue(onChange)}
      >
        <SelectTrigger
          id={`${id}-trigger`}
          aria-labelledby={`${id}-label`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
