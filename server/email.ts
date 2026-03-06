import { getUncachableResendClient } from "./resend";
import { storage } from "./storage";
import type { User, Donation, Organization } from "@shared/schema";

type SafeUser = Omit<User, "password">;

const APP_NAME = "Legacy Connect";

function getBaseUrl(): string {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL;
  const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
  if (domain) return `https://${domain}`;
  return `http://localhost:5000`;
}

export function buildEmailHtml(
  heading: string,
  bodyContent: string,
  buttonText: string | null,
  buttonColor: string,
  buttonUrl: string
): string {
  const buttonHtml = buttonText
    ? `<div style="text-align: center; margin-top: 24px;">
        <a href="${buttonUrl}" style="display: inline-block; background-color: ${buttonColor}; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
          ${buttonText}
        </a>
      </div>`
    : "";

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
      <div style="text-align: center; margin-bottom: 32px;">
        <div style="display: inline-block; width: 48px; height: 48px; background-color: ${buttonColor}; border-radius: 8px; line-height: 48px; color: white; font-weight: bold; font-size: 18px;">LC</div>
        <h1 style="margin: 16px 0 0; font-size: 24px; color: #111827;">${heading}</h1>
      </div>
      <div style="background-color: #f9fafb; border-radius: 12px; padding: 32px; margin-bottom: 24px;">
        ${bodyContent}
        ${buttonHtml}
      </div>
      <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
        &copy; ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.
      </p>
    </div>
  `;
}

function replaceVars(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value);
  }
  return result;
}

export async function sendWelcomeEmail(user: User): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const template = await storage.getEmailTemplateByType("welcome");
    const vars = { APP_NAME, firstName: user.firstName, lastName: user.lastName };

    if (template && template.isActive) {
      const subject = replaceVars(template.subject, vars);
      const heading = replaceVars(template.heading, vars);
      const body = replaceVars(template.bodyHtml, vars);
      const html = buildEmailHtml(heading, body, template.buttonText ? replaceVars(template.buttonText, vars) : null, template.buttonColor || "#3B82F6", `${getBaseUrl()}/feed`);
      await client.emails.send({ from: fromEmail || `${APP_NAME} <noreply@resend.dev>`, to: user.email, subject, html });
    } else {
      await client.emails.send({
        from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
        to: user.email,
        subject: `Welcome to ${APP_NAME}!`,
        html: buildEmailHtml(`Welcome to ${APP_NAME}`, `<p>Hi ${user.firstName},</p><p>Welcome to ${APP_NAME}! We're thrilled to have you join our community.</p>`, "Get Started", "#3B82F6", `${getBaseUrl()}/feed`),
      });
    }
    console.log(`Welcome email sent to ${user.email}`);
  } catch (error) {
    console.error("Failed to send welcome email:", error);
  }
}

export async function sendPasswordResetEmail(user: User, resetToken: string): Promise<void> {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    const resetUrl = `${getBaseUrl()}/reset-password?token=${resetToken}`;
    const template = await storage.getEmailTemplateByType("password_reset");
    const vars = { APP_NAME, firstName: user.firstName, lastName: user.lastName };

    if (template && template.isActive) {
      const subject = replaceVars(template.subject, vars);
      const heading = replaceVars(template.heading, vars);
      const body = replaceVars(template.bodyHtml, vars) + `<p style="margin: 16px 0 0; font-size: 12px; color: #9ca3af; word-break: break-all;">Or copy and paste this link: ${resetUrl}</p>`;
      const html = buildEmailHtml(heading, body, template.buttonText ? replaceVars(template.buttonText, vars) : null, template.buttonColor || "#3B82F6", resetUrl);
      await client.emails.send({ from: fromEmail || `${APP_NAME} <noreply@resend.dev>`, to: user.email, subject, html });
    } else {
      await client.emails.send({
        from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
        to: user.email,
        subject: `Reset Your ${APP_NAME} Password`,
        html: buildEmailHtml("Password Reset Request", `<p>Hi ${user.firstName},</p><p>We received a request to reset your password. Click the button below to choose a new password. This link will expire in 1 hour.</p><p style="font-size:14px;color:#6b7280;">If you didn't request this, you can safely ignore this email.</p><p style="font-size:12px;color:#9ca3af;word-break:break-all;">Or copy and paste this link: ${resetUrl}</p>`, "Reset Password", "#3B82F6", resetUrl),
      });
    }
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
    const donationDate = new Date(donation.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const formattedAmount = (donation.amount / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const template = await storage.getEmailTemplateByType("donation_receipt");
    const vars = {
      APP_NAME, firstName: user.firstName, lastName: user.lastName,
      orgName: organization.name, amount: formattedAmount, donationDate,
      donationType: donation.isRecurring ? "Recurring" : "One-time",
    };

    if (template && template.isActive) {
      const subject = replaceVars(template.subject, vars);
      const heading = replaceVars(template.heading, vars);
      const body = replaceVars(template.bodyHtml, vars);
      const html = buildEmailHtml(heading, body, template.buttonText ? replaceVars(template.buttonText, vars) : null, template.buttonColor || "#3B82F6", `${getBaseUrl()}/giving`);
      await client.emails.send({ from: fromEmail || `${APP_NAME} <noreply@resend.dev>`, to: user.email, subject, html });
    } else {
      await client.emails.send({
        from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
        to: user.email,
        subject: `Donation Receipt - ${formattedAmount} to ${organization.name}`,
        html: buildEmailHtml("Donation Receipt", `<p>Dear ${user.firstName} ${user.lastName},</p><p>Thank you for your generous contribution!</p>`, null, "#3B82F6", "#"),
      });
    }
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
    const template = await storage.getEmailTemplateByType("join_request_notification");
    const vars = {
      APP_NAME, firstName: admin.firstName, lastName: admin.lastName,
      orgName: organization.name,
      requesterName: `${requestUser.firstName} ${requestUser.lastName}`,
      requesterEmail: requestUser.email,
    };

    if (template && template.isActive) {
      const subject = replaceVars(template.subject, vars);
      const heading = replaceVars(template.heading, vars);
      const body = replaceVars(template.bodyHtml, vars);
      const html = buildEmailHtml(heading, body, template.buttonText ? replaceVars(template.buttonText, vars) : null, template.buttonColor || "#3B82F6", `${getBaseUrl()}/join-requests`);
      await client.emails.send({ from: fromEmail || `${APP_NAME} <noreply@resend.dev>`, to: admin.email, subject, html });
    } else {
      await client.emails.send({
        from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
        to: admin.email,
        subject: `New Join Request - ${requestUser.firstName} ${requestUser.lastName} wants to join ${organization.name}`,
        html: buildEmailHtml("New Join Request", `<p>Hi ${admin.firstName},</p><p><strong>${requestUser.firstName} ${requestUser.lastName}</strong> (${requestUser.email}) has requested to join <strong>${organization.name}</strong>.</p><p>Please review their request.</p>`, "Review Request", "#3B82F6", `${getBaseUrl()}/join-requests`),
      });
    }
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
    const template = await storage.getEmailTemplateByType("join_request_decision");
    const vars = {
      APP_NAME, firstName: user.firstName, lastName: user.lastName,
      orgName: organization.name,
      decision,
      decisionTitle: isApproved ? "Approved" : "Declined",
      decisionBody: isApproved
        ? `<p>Great news! Your request to join <strong>${organization.name}</strong> has been approved. You now have full access to the organization's community.</p>`
        : `<p>We're sorry, but your request to join <strong>${organization.name}</strong> was not approved at this time. If you believe this is an error, please contact the organization's administrators.</p>`,
      decisionButton: isApproved ? "Go to Your Community" : "",
      decisionColor: isApproved ? "#10B981" : "#EF4444",
    };

    if (template && template.isActive) {
      const subject = replaceVars(template.subject, vars);
      const heading = replaceVars(template.heading, vars);
      const body = replaceVars(template.bodyHtml, vars);
      const btnText = template.buttonText ? replaceVars(template.buttonText, vars) : null;
      const btnColor = replaceVars(template.buttonColor || "#3B82F6", vars);
      const finalBtnText = btnText && btnText.length > 0 ? btnText : null;
      const html = buildEmailHtml(heading, body, isApproved ? finalBtnText : null, btnColor, `${getBaseUrl()}/feed`);
      await client.emails.send({ from: fromEmail || `${APP_NAME} <noreply@resend.dev>`, to: user.email, subject, html });
    } else {
      const approvedBody = `<p>Hi ${user.firstName},</p><p>Great news! Your request to join <strong>${organization.name}</strong> has been approved.</p>`;
      const rejectedBody = `<p>Hi ${user.firstName},</p><p>We're sorry, but your request to join <strong>${organization.name}</strong> was not approved at this time.</p>`;
      await client.emails.send({
        from: fromEmail || `${APP_NAME} <noreply@resend.dev>`,
        to: user.email,
        subject: `Your request to join ${organization.name} has been ${decision}`,
        html: buildEmailHtml(isApproved ? "Request Approved" : "Request Declined", isApproved ? approvedBody : rejectedBody, isApproved ? "Go to Your Community" : null, isApproved ? "#10B981" : "#EF4444", `${getBaseUrl()}/feed`),
      });
    }
    console.log(`Join request ${decision} email sent to ${user.email}`);
  } catch (error) {
    console.error(`Failed to send join request ${decision} email:`, error);
  }
}
