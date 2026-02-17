"""
Notification service — email sending with templates.
"""

import logging
from typing import Optional

from app.config import settings

logger = logging.getLogger(__name__)


class NotificationService:
    """Handles email notifications using SendGrid (or falling back to logging)."""

    def __init__(self):
        self.configured = bool(settings.SENDGRID_API_KEY)
        if self.configured:
            try:
                import sendgrid
                self.sg = sendgrid.SendGridAPIClient(api_key=settings.SENDGRID_API_KEY)
                logger.info("SendGrid email service initialized")
            except Exception as e:
                logger.warning(f"SendGrid init failed: {e}")
                self.configured = False

    def send_interview_invite(
        self,
        candidate_email: str,
        candidate_name: str,
        role: str,
        interview_date: str,
        interview_time: str,
        video_link: Optional[str] = None,
    ):
        """Send interview invitation email."""
        subject = f"Interview Invitation - {role} at {settings.COMPANY_NAME}"
        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Interview Invitation</h2>
        <p>Dear {candidate_name},</p>
        <p>Congratulations! You've been shortlisted for the <strong>{role}</strong> position at {settings.COMPANY_NAME}.</p>
        <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Interview Details:</h3>
            <p>📅 <strong>Date:</strong> {interview_date}</p>
            <p>🕐 <strong>Time:</strong> {interview_time}</p>
            <p>⏱ <strong>Duration:</strong> 45 minutes</p>
            {f'<p>🔗 <strong>Meeting Link:</strong> <a href="{video_link}">{video_link}</a></p>' if video_link else ''}
        </div>
        <p>Best regards,<br>HR Team, {settings.COMPANY_NAME}</p>
        </body>
        </html>
        """
        self._send_email(candidate_email, subject, body)

    def send_reminder(
        self,
        candidate_email: str,
        candidate_name: str,
        role: str,
        interview_date: str,
        interview_time: str,
        hours_before: int = 24,
    ):
        """Send interview reminder."""
        subject = f"Reminder: Interview {'Tomorrow' if hours_before == 24 else 'in 1 Hour'} - {role}"
        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Interview Reminder</h2>
        <p>Hi {candidate_name},</p>
        <p>This is a reminder about your interview scheduled for {'tomorrow' if hours_before == 24 else 'in 1 hour'}.</p>
        <div style="background: #fef3c7; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p>📅 {interview_date} at {interview_time}</p>
        </div>
        <h3>Interview Tips:</h3>
        <ul>
            <li>Test your internet and camera</li>
            <li>Keep your resume handy</li>
            <li>Be ready 5 minutes early</li>
        </ul>
        <p>Good luck!</p>
        </body>
        </html>
        """
        self._send_email(candidate_email, subject, body)

    def send_status_update(
        self,
        candidate_email: str,
        candidate_name: str,
        status: str,
        role: str,
    ):
        """Send candidate status update."""
        subject = f"Application Update - {role} at {settings.COMPANY_NAME}"
        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif;">
        <h2>Application Status Update</h2>
        <p>Dear {candidate_name},</p>
        <p>Your application for <strong>{role}</strong> at {settings.COMPANY_NAME} has been updated.</p>
        <p>Status: <strong>{status.replace('_', ' ').title()}</strong></p>
        <p>Best regards,<br>HR Team</p>
        </body>
        </html>
        """
        self._send_email(candidate_email, subject, body)

    def _send_email(self, to_email: str, subject: str, html_content: str):
        """Send an email via SendGrid or log it."""
        if self.configured:
            try:
                from sendgrid.helpers.mail import Mail
                message = Mail(
                    from_email=settings.FROM_EMAIL,
                    to_emails=to_email,
                    subject=subject,
                    html_content=html_content,
                )
                response = self.sg.send(message)
                logger.info(f"Email sent to {to_email}: {subject} (status: {response.status_code})")
            except Exception as e:
                logger.error(f"Email send failed: {e}")
        else:
            logger.info(f"📧 [EMAIL NOT SENT - SendGrid not configured]\n  To: {to_email}\n  Subject: {subject}")


# Singleton
notification_service = NotificationService()
