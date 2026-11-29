"""SMTP submission with an aligned DKIM signature for Pyfit verification mail."""
from email import policy
from email.utils import make_msgid
from pathlib import Path
import smtplib

import dkim
from django.conf import settings
from django.core.mail.backends.smtp import EmailBackend


class SignedEmailBackend(EmailBackend):
    def _send(self, email_message):
        recipients = [self.prep_address(address) for address in email_message.recipients()]
        if not recipients:
            return False

        domain = settings.EMAIL_DKIM_DOMAIN
        message = email_message.message(policy=policy.SMTP)
        if not any(key.lower() == "message-id" for key in email_message.extra_headers):
            message.replace_header("Message-ID", make_msgid(domain=domain))
        payload = message.as_bytes()
        signature = dkim.sign(
            payload,
            selector=settings.EMAIL_DKIM_SELECTOR.encode("ascii"),
            domain=domain.encode("ascii"),
            privkey=Path(settings.EMAIL_DKIM_KEY_FILE).read_bytes(),
            include_headers=[b"from", b"to", b"subject", b"date", b"message-id",
                             b"mime-version", b"content-type", b"content-transfer-encoding"],
        )
        try:
            self.connection.sendmail(
                self.prep_address(email_message.from_email), recipients, signature + payload
            )
        except smtplib.SMTPException:
            if not self.fail_silently:
                raise
            return False
        return True
