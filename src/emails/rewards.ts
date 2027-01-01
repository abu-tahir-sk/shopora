export const RewardPointsEmail = ({
  customerName,
  points,
  title,
  message,
  ctaLabel = "View My Rewards",
  ctaUrl,
}: {
  customerName: string;
  points: number;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) => {
  const link = ctaUrl || `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/rewards`;
  return `
    <!DOCTYPE html>
    <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9f9f9; padding: 40px 0;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 40px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); text-align: center;">
          <h1 style="margin-top: 0; font-size: 24px; font-weight: 300; letter-spacing: 1px; color: #111;">SHOPORA</h1>
          <h2 style="font-size: 20px; font-weight: 500; color: #111; margin-top: 32px;">${title}</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.5; margin: 20px 0;">
            Hi ${customerName || "Shopora Member"},
          </p>
          <div style="background-color: #fafafa; padding: 20px; border-radius: 4px; margin: 24px 0; border: 1px solid #eaeaea;">
            <p style="margin: 0 0 6px 0; font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 1px;">Reward Points</p>
            <p style="margin: 0; font-size: 30px; font-weight: 600; color: #111;">+${points.toLocaleString("en-IN")} pts</p>
          </div>
          <p style="color: #666; font-size: 15px; line-height: 1.6; margin: 20px 0;">${message}</p>
          <div style="margin-top: 32px;">
            <a href="${link}" style="display: inline-block; background-color: #111; color: #fff; padding: 14px 28px; text-decoration: none; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">${ctaLabel}</a>
          </div>
          <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 40px 0 20px 0;" />
          <p style="color: #999; font-size: 12px; margin: 0;">1 point = ₹1 at checkout. Minimum redemption limits apply.</p>
        </div>
      </body>
    </html>
  `;
};
