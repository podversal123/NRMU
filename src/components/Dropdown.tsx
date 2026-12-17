"use client";

import { Children, Fragment, isValidElement } from "react";
import Select, { type SelectOption } from "./Select";

type Props = {
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  children: React.ReactNode;
};

type ElementProps = { value?: string | number; label?: string; disabled?: boolean; children?: React.ReactNode };

const text = (node: React.ReactNode): string => Children.toArray(node).map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : "")).join("");

/**
 * The site's dropdown written like a plain <select>: the same <option> and <optgroup> children and the same
 * props. A disabled empty option is the prompt, and a group's name shows as a tag beside each of its options.
 */
export default function Dropdown({ children, value, defaultValue, onChange, className = "", "aria-label": label, ...rest }: Props) {
  const options: SelectOption[] = [];
  let prompt: string | undefined;
  const read = (node: React.ReactNode, hint?: string) =>
    Children.forEach(node, (child) => {
      if (!isValidElement<ElementProps>(child)) return;
      const p = child.props;
      if (child.type === "optgroup") read(p.children, p.label);
      else if (child.type === Fragment) read(p.children, hint);
      else if (p.disabled) prompt = text(p.children);
      else options.push({ value: String(p.value ?? text(p.children)), label: text(p.children), hint });
    });
  read(children);

  // as the browser's own select does: with nothing matching and no prompt, the first option is the chosen one
  const given = String(defaultValue ?? "");
  const start = options.some((o) => o.value === given) ? given : prompt === undefined ? (options[0]?.value ?? "") : "";

  return (
    <Select
      {...rest}
      options={options}
      value={value === undefined ? undefined : String(value)}
      defaultValue={start}
      onChange={onChange && ((v) => onChange({ target: { value: v } }))}
      placeholder={prompt}
      clearable={false}
      label={label}
      className={`${className} font-normal`}
    />
  );
}
