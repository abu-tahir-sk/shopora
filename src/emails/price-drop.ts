import { formatPrice } from "@/lib/utils";

export const PriceDropEmail = ({
  productName,
  productUrl,
  oldPrice,
  newPrice,
  imageUrl,
}: {
  productName: string;
  productUrl: string;
  oldPrice: number;
  newPrice: number;
  imageUrl?: string | null;
}) => {
  const savings = Math.max(oldPrice - newPrice, 0);
  const savingsPercent =
    oldPrice > 0 ? Math.round((savings / oldPrice) * 100) : 0;

  return `
    <!DOCTYPE html>
    <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f2; padding: 40px 0; margin: 0;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 40px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          <p style="margin: 0 0 4px; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: #A38C6D;">Shopora</p>
          <h1 style="margin: 0 0 16px; font-size: 26px; font-weight: 300; color: #111;">A piece you love just dropped in price</h1>
          <p style="color: #666; font-size: 15px; line-height: 1.6;">
            Good news &mdash; the price on <strong style="color: #111;">${productName}</strong> has been reduced.
            ${savingsPercent > 0 ? `You save ${savingsPercent}% (${formatPrice(savings)}).` : ""}
          </p>

          ${
            imageUrl
              ? `<div style="margin: 24px 0; border-radius: 8px; overflow: hidden; border: 1px solid #eee;">
                  <img src="${imageUrl}" alt="${productName}" style="display: block; width: 100%; max-height: 320px; object-fit: cover;" />
                </div>`
              : ""
          }

          <div style="background-color: #faf8f5; border: 1px solid #eee7dd; padding: 20px; border-radius: 8px; margin: 24px 0;">
            <p style="margin: 0 0 8px; font-size: 17px; font-weight: 500; color: #111;">${productName}</p>
            <p style="margin: 0; font-size: 20px; font-weight: 600; color: #A38C6D;">
              ${formatPrice(newPrice)}
              <span style="margin-left: 8px; font-size: 14px; font-weight: 400; color: #999; text-decoration: line-through;">
                ${formatPrice(oldPrice)}
              </span>
            </p>
          </div>

          <div style="text-align: center; margin-top: 32px;">
            <a href="${productUrl}" style="display: inline-block; background-color: #A38C6D; color: #ffffff; padding: 14px 34px; text-decoration: none; font-size: 12px; text-transform: uppercase; letter-spacing: 2px; border-radius: 6px;">
              View Product
            </a>
          </div>

          <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 36px 0 20px 0;" />
          <p style="color: #999; font-size: 12px; text-align: center; margin: 0;">
            You received this email because you requested a price-drop alert on Shopora.
          </p>
        </div>
      </body>
    </html>
  `;
};
