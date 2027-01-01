import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import Razorpay from "razorpay";
import { sendEmail } from "@/lib/resend";
import { OrderConfirmationEmail } from "@/emails/order-confirmation";
import { getActiveBundleOffers } from "@/lib/bundles";
import { calculateBundleDiscount } from "@/lib/bundle-calculator";
import {
  getLoyaltySettings,
  getMaxRedeemablePoints,
  reservePointsForOrder,
} from "@/lib/loyalty";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_test_mock",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "mock_secret",
});

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Please log in to place an order." }, { status: 401 });
    }

    const {
      items,
      shippingAddress,
      shippingAddressId,
      saveAddressToProfile,
      couponCode,
      paymentMethod = "ONLINE",
      pointsToRedeem,
    } = await req.json();

    if (!items || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    // 1. Calculate totals securely from DB prices instead of client provided prices
    let subtotal = 0;
    const orderItemsData: Array<{
      productId: string;
      variantId?: string;
      quantity: number;
      price: number;
    }> = [];

    for (const item of items) {
      if (item.variantId) {
        const variant = await db.productVariant.findUnique({
          where: { id: item.variantId },
          include: { product: true },
        });
        if (!variant) {
          return NextResponse.json({ error: `Variant not found for: ${item.name}` }, { status: 404 });
        }
        if (variant.stock < item.quantity) {
          return NextResponse.json(
            { error: `Not enough stock for variant of: ${variant.product.name}` },
            { status: 400 }
          );
        }
        const price = variant.price || variant.product.price;
        subtotal += price * item.quantity;
        orderItemsData.push({
          productId: variant.productId,
          variantId: variant.id,
          quantity: item.quantity,
          price: price,
        });
      } else {
        const product = await db.product.findUnique({ where: { id: item.productId } });
        if (!product) {
          return NextResponse.json({ error: `Product not found: ${item.name}` }, { status: 404 });
        }
        if (product.stock < item.quantity) {
          return NextResponse.json({ error: `Not enough stock for: ${item.name}` }, { status: 400 });
        }
        subtotal += product.price * item.quantity;
        orderItemsData.push({
          productId: product.id,
          quantity: item.quantity,
          price: product.price,
        });
      }
    }

    let shipping = subtotal > 9999 ? 0 : 99; // Free shipping over 9999
    let discount = 0;

    // Room bundle discount (recalculated securely from DB-configured bundles)
    const { bundles, settings } = await getActiveBundleOffers();
    const bundlePricing = calculateBundleDiscount(orderItemsData, bundles, settings);
    const bundleDiscount = bundlePricing.discountAmount;
    const bundleName = bundlePricing.appliedBundle?.label || null;

    // 2. Apply Coupon
    if (couponCode) {
      const coupon = await db.coupon.findUnique({ where: { code: couponCode } });
      if (coupon && coupon.isActive && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
        if (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) {
          if (!coupon.minOrderAmount || subtotal >= coupon.minOrderAmount) {
            if (coupon.discountType === "PERCENTAGE") {
              discount = (subtotal * coupon.discountValue) / 100;
              if (coupon.maxDiscount && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
            } else if (coupon.discountType === "FIXED") {
              discount = coupon.discountValue;
            } else if (coupon.discountType === "FREE_SHIPPING") {
              shipping = 0;
            }
          }
        }
      }
    }

    // 3. Apply Loyalty Reward Points (1 point = ₹1)
    const payableBeforePoints = Math.max(0, subtotal + shipping - discount - bundleDiscount);
    const loyaltySettings = await getLoyaltySettings();
    const requestedPointsRaw = Number(pointsToRedeem || 0);
    const requestedPoints = Number.isFinite(requestedPointsRaw) ? Math.floor(requestedPointsRaw) : 0;
    let appliedPoints = 0;
    let loyaltyDiscount = 0;

    if (requestedPoints > 0) {
      if (!loyaltySettings.isActive) {
        return NextResponse.json(
          { error: "Reward points redemption is currently unavailable." },
          { status: 400 }
        );
      }

      const userRow = await db.user.findUnique({
        where: { id: session.user.id },
        select: { loyaltyPoints: true },
      });
      const balance = userRow?.loyaltyPoints ?? 0;

      if (requestedPoints < loyaltySettings.minRedeemPoints) {
        return NextResponse.json(
          {
            error: `Minimum ${loyaltySettings.minRedeemPoints} reward points are required to redeem.`,
          },
          { status: 400 }
        );
      }

      if (requestedPoints > balance) {
        return NextResponse.json(
          { error: "You do not have enough reward points for this redemption." },
          { status: 400 }
        );
      }

      const maxAllowed = getMaxRedeemablePoints(balance, payableBeforePoints, loyaltySettings);
      if (requestedPoints > maxAllowed) {
        return NextResponse.json(
          { error: `You can redeem up to ${maxAllowed} reward points on this order.` },
          { status: 400 }
        );
      }

      appliedPoints = requestedPoints;
      loyaltyDiscount = Math.min(appliedPoints, payableBeforePoints);
    }

    let total = payableBeforePoints - loyaltyDiscount;
    if (total < 0) total = 0;

    // 4. Resolve Address
    let addressIdToUse = shippingAddressId;

    if (shippingAddressId) {
      const existingAddress = await db.address.findFirst({
        where: { id: shippingAddressId, userId: session.user.id },
      });
      if (existingAddress) {
        addressIdToUse = existingAddress.id;
      } else {
        addressIdToUse = null;
      }
    }

    if (!addressIdToUse) {
      if (!shippingAddress || !shippingAddress.street || !shippingAddress.city || !shippingAddress.pinCode) {
        return NextResponse.json({ error: "Shipping address is incomplete" }, { status: 400 });
      }

      const createdAddress = await db.address.create({
        data: {
          userId: session.user.id,
          label: shippingAddress.label || "Home",
          street: shippingAddress.street,
          city: shippingAddress.city,
          state: shippingAddress.state || "",
          pinCode: shippingAddress.pinCode,
          phone: shippingAddress.phone || "",
          country: "India",
          isDefault: saveAddressToProfile ? false : false,
        },
      });

      addressIdToUse = createdAddress.id;
    }

    // 5. Generate unique order number
    const orderNumber = `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    // 6. Handle COD (Cash On Delivery)
    if (paymentMethod === "COD") {
      const order = await db.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            orderNumber,
            userId: session.user.id,
            subtotal,
            discount,
            bundleDiscount,
            bundleName,
            loyaltyDiscount,
            pointsRedeemed: appliedPoints,
            shipping,
            tax: 0,
            total,
            couponCode: couponCode || null,
            shippingAddressId: addressIdToUse,
            orderStatus: "CONFIRMED",
            paymentStatus: "PENDING",
            items: {
              create: orderItemsData,
            },
            statusHistory: {
              create: {
                status: "CONFIRMED",
                note: "Order placed with Cash on Delivery",
              },
            },
          },
          include: {
            items: {
              include: { product: true },
            },
          },
        });

        // Initialize Payment record as COD
        await tx.payment.create({
          data: {
            orderId: created.id,
            amount: total,
            currency: "INR",
            status: "PENDING",
            paymentMethod: "COD",
          },
        });

        // Atomically decrement stock and update coupon usage in transaction
        for (const item of created.items) {
          if (item.variantId) {
            const variant = await tx.productVariant.findUnique({
              where: { id: item.variantId },
            });
            if (variant) {
              const newStock = Math.max(0, variant.stock - item.quantity);
              await tx.productVariant.update({
                where: { id: item.variantId },
                data: { stock: newStock },
              });
              await tx.inventoryTransaction.create({
                data: {
                  productId: item.productId,
                  variantId: item.variantId,
                  previousStock: variant.stock,
                  changedAmount: -item.quantity,
                  newStock,
                  reason: `Order #${created.orderNumber} Placed (COD)`,
                  userId: session.user.id,
                },
              });
            }
          } else {
            const product = await tx.product.findUnique({
              where: { id: item.productId },
            });
            if (product) {
              const newStock = Math.max(0, product.stock - item.quantity);
              await tx.product.update({
                where: { id: item.productId },
                data: { stock: newStock },
              });
              await tx.inventoryTransaction.create({
                data: {
                  productId: item.productId,
                  previousStock: product.stock,
                  changedAmount: -item.quantity,
                  newStock,
                  reason: `Order #${created.orderNumber} Placed (COD)`,
                  userId: session.user.id,
                },
              });
            }
          }
        }

        if (couponCode) {
          await tx.coupon.update({
            where: { code: couponCode },
            data: { usedCount: { increment: 1 } },
          });
        }

        if (appliedPoints > 0) {
          await reservePointsForOrder(tx, {
            userId: session.user.id,
            points: appliedPoints,
            orderId: created.id,
            orderNumber: created.orderNumber,
          });
        }

        return created;
      });

      // Clear user's cart in DB
      const userCart = await db.cart.findUnique({
        where: { userId: session.user.id },
      });
      if (userCart) {
        await db.cartItem.deleteMany({
          where: { cartId: userCart.id },
        });
      }

      // Send confirmation email
      if (session.user.email) {
        const emailItems = order.items.map((item) => ({
          name: item.product.name,
          quantity: item.quantity,
          price: item.price,
        }));

        sendEmail({
          to: session.user.email,
          subject: `Order Confirmation #${order.orderNumber} (Cash on Delivery)`,
          html: OrderConfirmationEmail({
            customerName: session.user.name || "Customer",
            orderNumber: order.orderNumber,
            total: order.total,
            items: emailItems,
          }),
        }).catch((err) => console.error("Email send failed:", err));
      }

      return NextResponse.json({
        success: true,
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentMethod: "COD",
      });
    }

    // 7. Handle ONLINE (Razorpay / Digital)
    const order = await db.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          userId: session.user.id,
          subtotal,
          discount,
          bundleDiscount,
          bundleName,
          loyaltyDiscount,
          pointsRedeemed: appliedPoints,
          shipping,
          tax: 0,
          total,
          couponCode: couponCode || null,
          shippingAddressId: addressIdToUse,
          orderStatus: "PENDING",
          paymentStatus: "PENDING",
          items: {
            create: orderItemsData,
          },
          statusHistory: {
            create: {
              status: "PENDING",
              note: "Order placed, awaiting online payment",
            },
          },
        },
      });

      if (appliedPoints > 0) {
        await reservePointsForOrder(tx, {
          userId: session.user.id,
          points: appliedPoints,
          orderId: created.id,
          orderNumber: created.orderNumber,
        });
      }

      return created;
    });

    const options = {
      amount: Math.round(total * 100), // paise
      currency: "INR",
      receipt: order.id,
    };

    let razorpayOrderId = `mock_rzp_${Date.now()}`;
    try {
      if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        const rzpOrder = await razorpay.orders.create(options);
        razorpayOrderId = rzpOrder.id;
      }
    } catch (e) {
      console.warn("Razorpay API create order error, using test fallback ID:", e);
    }

    // Initialize Payment record
    await db.payment.create({
      data: {
        orderId: order.id,
        amount: total,
        currency: "INR",
        razorpayId: razorpayOrderId,
        status: "PENDING",
        paymentMethod: "RAZORPAY",
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId,
      amount: options.amount,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "rzp_test_mock",
      paymentMethod: "ONLINE",
    });
  } catch (error: any) {
    console.error("Checkout order creation error:", error);
    if (error?.message === "INSUFFICIENT_POINTS") {
      return NextResponse.json(
        { error: "Insufficient reward points. Please refresh the page and try again." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message || "Failed to process order" }, { status: 500 });
  }
}
