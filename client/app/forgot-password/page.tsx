"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck } from "lucide-react";
import Swal from "sweetalert2";
import { apiPost } from "@/lib/api";
import { getThaiAlertMessage } from "@/lib/alert-message";

type ResetStep = "email" | "otp" | "password";

type VerifyOtpRes = {
  resetToken: string;
  user: {
    username: string;
    email: string | null;
    title: string | null;
    firstName: string | null;
    lastName: string | null;
  };
};

const steps = [
  { id: "email", label: "อีเมล", Icon: Mail },
  { id: "otp", label: "OTP", Icon: ShieldCheck },
  { id: "password", label: "รหัสผ่าน", Icon: KeyRound },
] as const;

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<ResetStep>("email");
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(""));
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const currentStepIndex = steps.findIndex((item) => item.id === step);
  const normalizedEmail = email.trim().toLowerCase();
  const otp = otpDigits.join("");

  useEffect(() => {
    const savedEmail = sessionStorage.getItem("passwordResetEmail") || "";
    const savedResetToken = sessionStorage.getItem("passwordResetToken") || "";

    if (savedEmail) setEmail(savedEmail);
    if (savedResetToken) {
      setResetToken(savedResetToken);
      setStep("password");
    } else if (savedEmail) {
      setStep("otp");
    }
  }, []);

  function fillOtpDigits(startIndex: number, value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6 - startIndex).split("");
    if (digits.length === 0) return;

    setOtpDigits((current) => {
      const next = [...current];
      digits.forEach((digit, offset) => {
        next[startIndex + offset] = digit;
      });
      return next;
    });

    otpInputRefs.current[Math.min(startIndex + digits.length, 5)]?.focus();
  }

  function handleOtpChange(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      fillOtpDigits(index, digits);
      return;
    }

    setOtpDigits((current) => {
      const next = [...current];
      next[index] = digits;
      return next;
    });

    if (digits && index < 5) otpInputRefs.current[index + 1]?.focus();
  }

  function handleOtpKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  }

  async function requestOtp() {
    if (!normalizedEmail) {
      await Swal.fire({
        icon: "warning",
        title: "กรอกอีเมล",
        text: "กรุณากรอกอีเมลที่ใช้ในระบบ",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
      return;
    }

    setLoading(true);
    try {
      await apiPost("/api/auth/forgot-password/request-otp", { email: normalizedEmail });
      setEmail(normalizedEmail);
      sessionStorage.setItem("passwordResetEmail", normalizedEmail);
      setStep("otp");
      await Swal.fire({
        icon: "success",
        title: "ส่งรหัส OTP แล้ว",
        text: "กรุณาตรวจสอบอีเมลของคุณ",
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err: unknown) {
      await Swal.fire({
        icon: "error",
        title: "ส่ง OTP ไม่สำเร็จ",
        text: getThaiAlertMessage(err, "กรุณาลองใหม่อีกครั้ง"),
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp() {
    if (otp.length !== 6) {
      await Swal.fire({
        icon: "warning",
        title: "กรอก OTP",
        text: "กรุณากรอกรหัส OTP 6 หลัก",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await apiPost<VerifyOtpRes>("/api/auth/forgot-password/verify-otp", {
        email: normalizedEmail,
        otp,
      });
      setResetToken(res.resetToken);
      sessionStorage.setItem("passwordResetToken", res.resetToken);
      sessionStorage.setItem("passwordResetUser", JSON.stringify(res.user));
      setStep("password");
    } catch (err: unknown) {
      await Swal.fire({
        icon: "error",
        title: "ยืนยัน OTP ไม่สำเร็จ",
        text: getThaiAlertMessage(err, "OTP ไม่ถูกต้องหรือหมดอายุ"),
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    if (!password || !confirmPassword) {
      await Swal.fire({
        icon: "warning",
        title: "กรอกรหัสผ่าน",
        text: "กรุณากรอกรหัสผ่านใหม่และยืนยันรหัสผ่าน",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    if (password.length < 8) {
      await Swal.fire({
        icon: "warning",
        title: "รหัสผ่านสั้นเกินไป",
        text: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    if (password !== confirmPassword) {
      await Swal.fire({
        icon: "warning",
        title: "รหัสผ่านไม่ตรงกัน",
        text: "กรุณายืนยันรหัสผ่านให้ตรงกัน",
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
      return;
    }

    setLoading(true);
    try {
      await apiPost("/api/auth/forgot-password/reset", { resetToken, password });
      sessionStorage.removeItem("passwordResetEmail");
      sessionStorage.removeItem("passwordResetToken");
      sessionStorage.removeItem("passwordResetUser");
      await Swal.fire({
        icon: "success",
        title: "ตั้งรหัสผ่านใหม่สำเร็จ",
        text: "กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่",
        confirmButtonText: "ไปหน้าเข้าสู่ระบบ",
        confirmButtonColor: "#2563eb",
      });
      window.location.assign("/login");
    } catch (err: unknown) {
      await Swal.fire({
        icon: "error",
        title: "ตั้งรหัสผ่านไม่สำเร็จ",
        text: getThaiAlertMessage(err, "กรุณาลองใหม่อีกครั้ง"),
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (step === "email") await requestOtp();
    if (step === "otp") await verifyOtp();
    if (step === "password") await resetPassword();
  }

  async function handleResend() {
    if (!normalizedEmail) return;
    setResending(true);
    try {
      await apiPost("/api/auth/forgot-password/request-otp", { email: normalizedEmail });
      await Swal.fire({
        icon: "success",
        title: "ส่ง OTP อีกครั้งแล้ว",
        text: "กรุณาตรวจสอบอีเมลของคุณ",
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err: unknown) {
      await Swal.fire({
        icon: "error",
        title: "ส่ง OTP ไม่สำเร็จ",
        text: getThaiAlertMessage(err, "กรุณารอสักครู่แล้วลองใหม่"),
        confirmButtonText: "ตกลง",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setResending(false);
    }
  }

  function goBack() {
    if (step === "password") {
      setPassword("");
      setConfirmPassword("");
      setResetToken("");
      sessionStorage.removeItem("passwordResetToken");
      sessionStorage.removeItem("passwordResetUser");
      setStep("otp");
      return;
    }
    if (step === "otp") {
      setOtpDigits(Array(6).fill(""));
      sessionStorage.removeItem("passwordResetEmail");
      setStep("email");
    }
  }

  const title = step === "password" ? "ตั้งรหัสผ่านใหม่" : step === "otp" ? "ยืนยัน OTP" : "ลืมรหัสผ่าน";
  const description =
    step === "email"
      ? "กรอกอีเมลที่ลงทะเบียนเพื่อรับรหัส OTP"
      : step === "otp"
        ? `กรอกรหัส OTP 6 หลักที่ส่งไปยัง ${email}`
        : "กำหนดรหัสผ่านใหม่สำหรับบัญชีของคุณ";
  const submitLabel =
    step === "email" ? "ส่งรหัส OTP" : step === "otp" ? "ยืนยัน OTP" : "บันทึกรหัสผ่านใหม่";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-3 py-5 font-sans sm:px-6 sm:py-8">
      <section className="w-full max-w-[580px] rounded-2xl border border-slate-200 bg-white px-5 py-8 shadow-[0_2px_5px_rgba(15,23,42,0.12)] sm:px-10 sm:py-10">
        <div className="mx-auto flex max-w-[480px] flex-col items-center text-center">
          <div className="flex h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-[#2563eb] text-white shadow-sm">
            <KeyRound size={30} strokeWidth={2.25} aria-hidden="true" />
          </div>
          <h1 className="mt-6 text-[28px] font-bold leading-tight text-slate-950 sm:text-3xl">{title}</h1>
          <p className="mt-2 min-h-5 text-sm text-slate-600 sm:text-base">{description}</p>

          <ol className="mt-8 grid w-full grid-cols-3 gap-2" aria-label="ขั้นตอนการตั้งรหัสผ่าน">
            {steps.map(({ id, label, Icon }, index) => {
              const active = index === currentStepIndex;
              const complete = index < currentStepIndex;
              return (
                <li key={id} className="flex flex-col items-center gap-1.5 text-xs sm:text-sm">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full border transition sm:h-14 sm:w-14 ${active || complete ? "border-[#2563eb] bg-[#2563eb] text-white" : "border-slate-200 bg-white text-slate-400"}`}>
                    <Icon size={21} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className={active || complete ? "font-medium text-[#2563eb]" : "text-slate-500"}>{label}</span>
                </li>
              );
            })}
          </ol>

          <form onSubmit={handleSubmit} className="mt-8 w-full text-left">
            {step === "email" ? (
              <div>
                <label htmlFor="email" className="mb-2 block text-base font-medium text-slate-800">อีเมลที่ลงทะเบียน</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={24} aria-hidden="true" />
                  <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="example@rmu.ac.th" suppressHydrationWarning className="h-14 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-4 text-base text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 sm:h-[60px]" />
                </div>
              </div>
            ) : null}

            {step === "otp" ? (
              <div>
                <label htmlFor="otp" className="mb-2 block text-base font-medium text-slate-800">รหัส OTP</label>
                <div className="grid grid-cols-6 gap-2 sm:gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        otpInputRefs.current[index] = element;
                      }}
                      id={index === 0 ? "otp" : undefined}
                      aria-label={`OTP หลักที่ ${index + 1}`}
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      value={digit}
                      onChange={(event) => handleOtpChange(index, event.target.value)}
                      onKeyDown={(event) => handleOtpKeyDown(index, event)}
                      onPaste={(event) => {
                        event.preventDefault();
                        fillOtpDigits(index, event.clipboardData.getData("text"));
                      }}
                      suppressHydrationWarning
                      className="h-12 min-w-0 rounded-lg border border-slate-300 bg-white text-center text-lg font-semibold text-slate-800 outline-none transition focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 sm:h-14 sm:rounded-xl sm:text-xl"
                    />
                  ))}
                </div>
                <button type="button" disabled={resending} onClick={handleResend} className="ml-auto mt-3 flex text-sm font-medium text-[#2563eb] transition hover:text-blue-800 disabled:text-slate-400">{resending ? "กำลังส่ง OTP..." : "ส่งรหัส OTP อีกครั้ง"}</button>
              </div>
            ) : null}

            {step === "password" ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="password" className="mb-2 block text-base font-medium text-slate-800">รหัสผ่านใหม่</label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={22} aria-hidden="true" />
                    <input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร" suppressHydrationWarning className="h-[52px] w-full rounded-xl border border-slate-300 bg-white pl-12 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 sm:h-14 sm:text-base" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#2563eb]" aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirm-password" className="mb-2 block text-base font-medium text-slate-800">ยืนยันรหัสผ่านใหม่</label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={22} aria-hidden="true" />
                    <input id="confirm-password" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="กรอกรหัสผ่านอีกครั้ง" suppressHydrationWarning className="h-[52px] w-full rounded-xl border border-slate-300 bg-white pl-12 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 sm:h-14 sm:text-base" />
                    <button type="button" onClick={() => setShowConfirmPassword((value) => !value)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#2563eb]" aria-label={showConfirmPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>{showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
                  </div>
                </div>
              </div>
            ) : null}

            <button type="submit" disabled={loading} suppressHydrationWarning className="mt-7 h-14 w-full rounded-xl bg-[#2563eb] text-base font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-300 sm:h-[60px] sm:text-lg">{loading ? "กำลังดำเนินการ..." : submitLabel}</button>
          </form>

          <div className="mt-7 w-full border-t border-slate-200 pt-6 text-center">
            {step !== "email" ? <button type="button" onClick={goBack} className="mb-4 text-sm font-medium text-slate-500 transition hover:text-[#2563eb]">ย้อนกลับขั้นก่อนหน้า</button> : null}
            <Link href="/login" className="block text-base font-medium text-[#2563eb] transition hover:text-blue-800">กลับไปหน้าเข้าสู่ระบบ</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
