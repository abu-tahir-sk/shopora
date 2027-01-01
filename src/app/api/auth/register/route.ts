import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { sendEmail } from "@/lib/resend";
import { WelcomeEmail } from "@/emails/welcome";
import { ensureUserReferralCode, linkReferralForNewUser } from "@/lib/loyalty";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  referralCode: z.string().trim().max(30).optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, referralCode } = registerSchema.parse(body);

    const existingUser = await db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "User with this email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await db.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
    });

    // Generate the user's own referral code so they can refer friends right away.
    await ensureUserReferralCode(newUser.id);

    let referralApplied = false;
    if (referralCode) {
      const referralResult = await linkReferralForNewUser({
        refereeId: newUser.id,
        referralCode,
      });
      referralApplied = referralResult.success;
      if (!referralResult.success) {
        console.warn("Referral code not applied at signup:", referralResult.error);
      }
    }

    sendEmail({
      to: email,
      subject: "Welcome to Shopora",
      html: WelcomeEmail({ customerName: name }),
    }).catch(console.error);

    return NextResponse.json(
      { message: "User registered successfully", referralApplied },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    }

    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "Something went wrong" },
      { status: 500 }
    );
  }
}
