/**
 * Local ambient declarations for tdesign-react 1.19.0 and tdesign-icons-react.
 *
 * Why this file exists: the published tdesign-react tarball ships compiled
 * components whose prop interfaces (`TdButtonProps`, `TdDrawerProps`, ...)
 * import from `./type`, but the `type.d.ts` files are NOT published (only
 * `type.js`). Props such as `theme` / `variant` / `count` / `footer` therefore
 * resolve as unknown and every call site falls back to "property not found".
 * tdesign-icons-react ships no typings at all.
 *
 * We declare exactly the prop surface this app uses so `tsc` type-checks our
 * call sites. This is a type-level declaration file only: runtime behavior
 * always comes from the installed tdesign-react package.
 */

declare module 'tdesign-icons-react' {
  import type * as React from 'react';
  export const RefreshIcon: React.FC<React.SVGProps<SVGSVGElement>>;
  export const AddIcon: React.FC<React.SVGProps<SVGSVGElement>>;
  export const CloseIcon: React.FC<React.SVGProps<SVGSVGElement>>;
  export const CheckCircleIcon: React.FC<React.SVGProps<SVGSVGElement>>;
  export const ErrorCircleIcon: React.FC<React.SVGProps<SVGSVGElement>>;
}

declare module 'tdesign-react' {
  import type * as React from 'react';

  export type SizeEnum = 'small' | 'medium' | 'large';

  export interface ButtonProps extends Omit<React.AllHTMLAttributes<HTMLElement>, 'content' | 'size' | 'type'> {
    theme?: 'default' | 'primary' | 'danger' | 'warning' | 'success';
    variant?: 'base' | 'outline' | 'dashed' | 'text';
    size?: SizeEnum;
    shape?: 'rectangle' | 'square' | 'round' | 'circle';
    block?: boolean;
    ghost?: boolean;
    loading?: boolean;
    disabled?: boolean;
    icon?: React.ReactNode;
    suffix?: React.ReactNode;
    content?: React.ReactNode | string;
    children?: React.ReactNode;
    onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  }
  export const Button: React.FunctionComponent<ButtonProps>;

  export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    count?: number | string;
    maxCount?: number;
    showZero?: boolean;
    dot?: boolean;
    offset?: [number, number];
    size?: SizeEnum;
    color?: string;
    children?: React.ReactNode;
  }
  export const Badge: React.FunctionComponent<BadgeProps>;

  export interface DrawerProps {
    visible?: boolean;
    size?: string;
    placement?: 'left' | 'right' | 'top' | 'bottom';
    header?: React.ReactNode | string;
    footer?: React.ReactNode;
    body?: React.ReactNode;
    closeBtn?: boolean | React.ReactNode;
    destroyOnClose?: boolean;
    showOverlay?: boolean;
    className?: string;
    children?: React.ReactNode;
    onClose?: (ctx: { e: React.MouseEvent<HTMLElement> }) => void;
    onCloseBtnClick?: (ctx: unknown) => void;
    onOverlayClick?: (ctx: unknown) => void;
  }
  export const Drawer: React.FunctionComponent<DrawerProps>;

  export interface MessageProps {
    theme?: 'info' | 'success' | 'warning' | 'error' | 'loading';
    variant?: 'default' | 'inline';
    content?: React.ReactNode | string;
    duration?: number;
    closeBtn?: boolean | string;
    className?: string;
    children?: React.ReactNode;
  }
  export const Message: React.FunctionComponent<MessageProps>;

  export interface InputProps {
    id?: string;
    value?: string;
    defaultValue?: string;
    onChange?: (value: string, ctx?: { e?: React.FormEvent<HTMLInputElement> }) => void;
    maxlength?: number;
    placeholder?: string;
    label?: React.ReactNode;
    status?: 'default' | 'success' | 'warning' | 'error';
    tips?: React.ReactNode;
    disabled?: boolean;
    className?: string;
    'data-testid'?: string;
  }
  export const Input: React.FunctionComponent<InputProps>;

  export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
    theme?: 'default' | 'primary' | 'warning' | 'success' | 'danger';
    variant?: 'dark' | 'light' | 'outline' | 'light-outline';
    size?: SizeEnum;
    shape?: 'square' | 'round' | 'mark';
    closable?: boolean;
    disabled?: boolean;
    children?: React.ReactNode;
  }
  export const Tag: React.FunctionComponent<TagProps>;

  export interface TableProps {
    rowKey?: string;
    columns?: Array<Record<string, unknown>>;
    data?: any[];
    loading?: boolean;
    hover?: boolean;
    stripe?: boolean;
    bordered?: boolean;
    tableLayout?: 'auto' | 'fixed';
    rowClassName?: (ctx: { row: any; rowIndex: number }) => string;
    onRowClick?: (ctx: { row: any; rowIndex: number; e: React.MouseEvent<HTMLElement> }) => void;
    empty?: React.ReactNode | string;
    size?: SizeEnum;
    className?: string;
    'data-testid'?: string;
  }
  export const Table: React.FunctionComponent<TableProps>;

  export interface DialogPluginResult {
    hide: () => void;
    destroy: () => void;
    update: (props: Record<string, unknown>) => void;
  }
  export const DialogPlugin: {
    confirm: (opts: {
      header?: React.ReactNode | string;
      body?: React.ReactNode | string;
      theme?: 'info' | 'warning' | 'danger' | 'success' | 'default';
      confirmBtn?: React.ReactNode | string | { content?: string };
      cancelBtn?: React.ReactNode | string | { content?: string };
      onConfirm?: (ctx: { e: React.MouseEvent<HTMLButtonElement> }) => void | Promise<void>;
      onCancel?: () => void;
      onClose?: () => void;
    }) => DialogPluginResult;
  };
}
