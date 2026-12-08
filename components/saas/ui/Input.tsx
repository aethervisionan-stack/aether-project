"use client";

import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const FIELD =
  "apple-input h-12 w-full rounded-xl border border-black/5 bg-[#F5F5F7] px-4 text-[15px] text-[#1D1D1F] outline-none transition-all duration-200 placeholder:text-[#6E6E73]/80 focus:border-[#0071E3] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 disabled:opacity-50";

type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className = "", ...rest }: InputProps) {
  return <input className={`${FIELD} ${className}`} {...rest} />;
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export function Select({ className = "", children, ...rest }: SelectProps) {
  return (
    <select className={`${FIELD} ${className}`} {...rest}>
      {children}
    </select>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({ className = "", ...rest }: TextareaProps) {
  return (
    <textarea
      className={`apple-input min-h-[7rem] w-full rounded-xl border border-black/5 bg-[#F5F5F7] px-4 py-3 text-[15px] text-[#1D1D1F] outline-none transition-all duration-200 placeholder:text-[#6E6E73]/80 focus:border-[#0071E3] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20 disabled:opacity-50 ${className}`}
      {...rest}
    />
  );
}
