"use server";

import bcrypt from "bcryptjs";
import { Prisma, UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINIMUM_PASSWORD_LENGTH = 8;
const BCRYPT_ROUNDS = 12;

type RegistrationField = "name" | "email" | "password";

export type RegistrationResult = {
  success: boolean;
  message: string;
  fieldErrors?: Partial<Record<RegistrationField, string>>;
};

function isDuplicateEmailError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function duplicateEmailResult(): RegistrationResult {
  return {
    success: false,
    message: "An account with this email already exists.",
    fieldErrors: { email: "An account with this email already exists." },
  };
}

export async function registerUser(
  formData: FormData,
): Promise<RegistrationResult> {
  const rawName = formData.get("name");
  const rawEmail = formData.get("email");
  const password = formData.get("password");
  const fieldErrors: Partial<Record<RegistrationField, string>> = {};

  const name = typeof rawName === "string" ? rawName.trim() : "";
  const email =
    typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

  if (!name || name.length > 100) {
    fieldErrors.name = "Enter a name of 1 to 100 characters.";
  }

  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    fieldErrors.email = "Enter a valid email address.";
  }

  if (
    typeof password !== "string" ||
    Array.from(password).length < MINIMUM_PASSWORD_LENGTH ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    fieldErrors.password = `Password must be at least ${MINIMUM_PASSWORD_LENGTH} characters and at most 72 UTF-8 bytes.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  if (typeof password !== "string") {
    return {
      success: false,
      message: "Please provide a valid password.",
      fieldErrors: { password: "Password is required." },
    };
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return duplicateEmailResult();
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await prisma.user.create({
      data: {
        name,
        email,
        password: passwordHash,
        role: UserRole.USER,
      },
      select: { id: true },
    });

    return {
      success: true,
      message: "Your account has been created.",
    };
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      return duplicateEmailResult();
    }

    console.error(
      "Registration failed due to a server error.",
      error instanceof Error ? error.name : "UnknownError",
    );

    return {
      success: false,
      message: "We couldn't create your account right now. Please try again later.",
    };
  }
}
