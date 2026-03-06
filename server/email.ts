import { getUncachableResendClient } from "./resend";
import type { User, Donation, Organization } from "@shared/schema";

type SafeUser = Omit<User, "password">;

const APP_NAME = "Legacy Connect";

function getBaseUrl(): string {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL;
  const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
  if (domain) return `https://${domain}`;
  return `http://localhost:5000`;
}

export async function sendWelcomeEmail(user: User): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    await client.emails.send({
      from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
      to: user.email,
      subject: `Welcome to ${APP_NAME}!`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; width: 48px; height: 48px; background-color: #3B82F6; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
            <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">Welcome to ${APP_NAME}</h1>
          </div>
          <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">Hi ${user.firstName},</p>
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">
              Welcome to ${APP_NAME}! We're thrilled to have you join our community. Here's what you can do to get started:
            </p>
            <ul style="margin: 0 0 16px; padding-left: 20px; font-size: 16px; color: #374151;">
              <li style="margin-bottom: 8px;">Complete your profile with your education and work experience</li>
              <li style="margin-bottom: 8px;">Connect with fellow members in the directory</li>
              <li style="margin-bottom: 8px;">Share updates and engage with your community feed</li>
              <li style="margin-bottom: 8px;">Check out upcoming events</li>
            </ul>
            <div style="text-align: center; margin-top: 24px;">
              <a href="${getBaseUrl()}/feed" style="display: inline-block; background-color: #3B82F6; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                Get Started
              </a>
            </div>
          </div>
          <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
            &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
          </p>
        </div>
      `,
    });
    console.log(`Welcome email sent to ${user.email}`);
  } catch (error) {
    console.error("Failed to send welcome email:", error);
  }
}

export async function sendPasswordResetEmail(user: User, resetToken: string): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const resetUrl = `${getBaseUrl()}/reset-password?token=${resetToken}`;
    await client.emails.send({
      from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
      to: user.email,
      subject: `Reset Your ${APP_NAME} Password`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; width: 48px; height: 48px; background-color: #3B82F6; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
            <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">Password Reset Request</h1>
          </div>
          <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">Hi ${user.firstName},</p>
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">
              We received a request to reset your password. Click the button below to choose a new password. This link will expire in 1 hour.
            </p>
            <div style="text-align: center; margin: 24px 0;">
              <a href="${resetUrl}" style="display: inline-block; background-color: #3B82F6; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                Reset Password
              </a>
            </div>
            <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
              If you didn't request this, you can safely ignore this email. Your password will remain unchanged.
            </p>
            <p style="margin: 0; font-size: 12px; color: #9ca3af; word-break: break-all;">
              Or copy and paste this link: ${resetUrl}
            </p>
          </div>
          <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
            &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
          </p>
        </div>
      `,
    });
    console.log(`Password reset email sent to ${user.email}`);
  } catch (error) {
    console.error("Failed to send password reset email:", error);
  }
}

export async function sendDonationReceiptEmail(
  user: User,
  donation: Donation,
  organization: Organization
): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const donationDate = new Date(donation.createdAt).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const formattedAmount = (donation.amount / 100).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });

    await client.emails.send({
      from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
      to: user.email,
      subject: `Donation Receipt - ${formattedAmount} to ${organization.name}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; width: 48px; height: 48px; background-color: #3B82F6; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
            <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">Donation Receipt</h1>
          </div>
          <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">Dear ${user.firstName} ${user.lastName},</p>
            <p style="margin: 0 0 24px; font-size: 16px; color: #374151;">
              Thank you for your generous contribution! This email serves as your official donation receipt.
            </p>
            <div style="background-color: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse; font-size: 15px;">
                <tr>
                  <td style="padding: 8px 0; color: #6b7280;">Donor Name</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 500;">${user.firstName} ${user.lastName}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #f3f4f6;">Organization</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 500; border-top: 1px solid #f3f4f6;">${organization.name}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #f3f4f6;">Date</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 500; border-top: 1px solid #f3f4f6;">${donationDate}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #f3f4f6;">Amount</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 600; font-size: 18px; border-top: 1px solid #f3f4f6;">${formattedAmount}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #f3f4f6;">Type</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 500; border-top: 1px solid #f3f4f6;">${donation.isRecurring ? "Recurring" : "One-time"}</td>
                </tr>
                ${donation.message ? `
                <tr>
                  <td style="padding: 8px 0; color: #6b7280; border-top: 1px solid #f3f4f6;">Message</td>
                  <td style="padding: 8px 0; color: #111827; text-align: right; font-weight: 500; border-top: 1px solid #f3f4f6;">${donation.message}</td>
                </tr>
                ` : ""}
              </table>
            </div>
            <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 16px;">
              <p style="margin: 0; font-size: 13px; color: #1e40af;">
                <strong>Tax Deductibility Notice:</strong> No goods or services were provided in exchange for this contribution. 
                This receipt may be used for tax purposes. Please retain for your records. 
                Consult your tax advisor regarding the deductibility of charitable contributions.
              </p>
            </div>
          </div>
          <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
            &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
          </p>
        </div>
      `,
    });
    console.log(`Donation receipt email sent to ${user.email}`);
  } catch (error) {
    console.error("Failed to send donation receipt email:", error);
  }
}

export async function sendJoinRequestNotification(
  admin: User | SafeUser,
  requestUser: User | SafeUser,
  organization: Organization
): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    await client.emails.send({
      from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
      to: admin.email,
      subject: `New Join Request - ${requestUser.firstName} ${requestUser.lastName} wants to join ${organization.name}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; width: 48px; height: 48px; background-color: #3B82F6; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
            <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">New Join Request</h1>
          </div>
          <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">Hi ${admin.firstName},</p>
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">
              <strong>${requestUser.firstName} ${requestUser.lastName}</strong> (${requestUser.email}) has requested to join <strong>${organization.name}</strong>.
            </p>
            <p style="margin: 0 0 24px; font-size: 16px; color: #374151;">
              Please review their request in your admin dashboard.
            </p>
            <div style="text-align: center;">
              <a href="${getBaseUrl()}/admin" style="display: inline-block; background-color: #3B82F6; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                Review Request
              </a>
            </div>
          </div>
          <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
            &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
          </p>
        </div>
      `,
    });
    console.log(`Join request notification sent to admin ${admin.email}`);
  } catch (error) {
    console.error("Failed to send join request notification:", error);
  }
}

export async function sendJoinRequestDecision(
  user: User | SafeUser,
  organization: Organization,
  decision: "approved" | "rejected"
): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const isApproved = decision === "approved";
    await client.emails.send({
      from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
      to: user.email,
      subject: `Your request to join ${organization.name} has been ${decision}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <div style="display: inline-block; width: 48px; height: 48px; background-color: ${isApproved ? "#10B981" : "#EF4444"}; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
            <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">Request ${isApproved ? "Approved" : "Declined"}</h1>
          </div>
          <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
            <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">Hi ${user.firstName},</p>
            ${isApproved ? `
              <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">
                Great news! Your request to join <strong>${organization.name}</strong> has been approved. You now have full access to the organization's community.
              </p>
              <div style="text-align: center; margin-top: 24px;">
                <a href="${getBaseUrl()}/feed" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                  Go to Your Community
                </a>
              </div>
            ` : `
              <p style="margin: 0 0 16px; font-size: 16px; color: #374151;">
                We're sorry, but your request to join <strong>${organization.name}</strong> was not approved at this time. If you believe this is an error, please contact the organization's administrators.
              </p>
            `}
          </div>
          <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
            &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
          </p>
        </div>
      `,
    });
    console.log(`Join request ${decision} email sent to ${user.email}`);
  } catch (error) {
    console.error(`Failed to send join request ${decision} email:`, error);
  }
}
