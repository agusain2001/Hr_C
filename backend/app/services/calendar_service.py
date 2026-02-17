"""Calendar Integration Service — Google Calendar & Outlook stubs."""
import logging
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)


class CalendarProvider(ABC):
    """Abstract calendar provider interface."""

    @abstractmethod
    async def create_event(self, title: str, start: datetime, end: datetime,
                           attendees: list[str], description: str = "") -> dict:
        ...

    @abstractmethod
    async def delete_event(self, event_id: str) -> bool:
        ...

    @abstractmethod
    async def update_event(self, event_id: str, **kwargs) -> dict:
        ...

    @abstractmethod
    async def get_availability(self, start: datetime, end: datetime) -> list[dict]:
        ...


class GoogleCalendarProvider(CalendarProvider):
    """Google Calendar API integration."""

    def __init__(self):
        self.credentials = getattr(settings, 'GOOGLE_CALENDAR_CREDENTIALS', None)
        self.calendar_id = getattr(settings, 'GOOGLE_CALENDAR_ID', 'primary')
        if not self.credentials:
            logger.info("Google Calendar not configured — running in stub mode")

    async def create_event(self, title: str, start: datetime, end: datetime,
                           attendees: list[str], description: str = "") -> dict:
        if not self.credentials:
            logger.info(f"[STUB] Would create Google Calendar event: {title} at {start}")
            return {"id": f"google_stub_{start.timestamp()}", "status": "stub", "provider": "google"}

        # Real implementation would use google-api-python-client
        # from googleapiclient.discovery import build
        # service = build('calendar', 'v3', credentials=self.credentials)
        # event = service.events().insert(calendarId=self.calendar_id, body={...}).execute()
        raise NotImplementedError("Set GOOGLE_CALENDAR_CREDENTIALS in .env")

    async def delete_event(self, event_id: str) -> bool:
        if not self.credentials:
            logger.info(f"[STUB] Would delete Google Calendar event: {event_id}")
            return True
        raise NotImplementedError("Set GOOGLE_CALENDAR_CREDENTIALS in .env")

    async def update_event(self, event_id: str, **kwargs) -> dict:
        if not self.credentials:
            logger.info(f"[STUB] Would update Google Calendar event: {event_id}")
            return {"id": event_id, "status": "stub_updated"}
        raise NotImplementedError("Set GOOGLE_CALENDAR_CREDENTIALS in .env")

    async def get_availability(self, start: datetime, end: datetime) -> list[dict]:
        if not self.credentials:
            return []
        raise NotImplementedError("Set GOOGLE_CALENDAR_CREDENTIALS in .env")


class OutlookCalendarProvider(CalendarProvider):
    """Microsoft Outlook / Graph API integration."""

    def __init__(self):
        self.client_id = getattr(settings, 'MICROSOFT_CLIENT_ID', None)
        self.client_secret = getattr(settings, 'MICROSOFT_CLIENT_SECRET', None)
        self.tenant_id = getattr(settings, 'MICROSOFT_TENANT_ID', None)
        if not self.client_id:
            logger.info("Outlook Calendar not configured — running in stub mode")

    async def create_event(self, title: str, start: datetime, end: datetime,
                           attendees: list[str], description: str = "") -> dict:
        if not self.client_id:
            logger.info(f"[STUB] Would create Outlook event: {title} at {start}")
            return {"id": f"outlook_stub_{start.timestamp()}", "status": "stub", "provider": "outlook"}

        # Real implementation would use Microsoft Graph API
        # import httpx
        # async with httpx.AsyncClient() as client:
        #     response = await client.post(f"https://graph.microsoft.com/v1.0/me/events", ...)
        raise NotImplementedError("Set MICROSOFT_CLIENT_ID/SECRET/TENANT_ID in .env")

    async def delete_event(self, event_id: str) -> bool:
        if not self.client_id:
            logger.info(f"[STUB] Would delete Outlook event: {event_id}")
            return True
        raise NotImplementedError("Set MICROSOFT_CLIENT_ID/SECRET/TENANT_ID in .env")

    async def update_event(self, event_id: str, **kwargs) -> dict:
        if not self.client_id:
            logger.info(f"[STUB] Would update Outlook event: {event_id}")
            return {"id": event_id, "status": "stub_updated"}
        raise NotImplementedError("Set MICROSOFT_CLIENT_ID/SECRET/TENANT_ID in .env")

    async def get_availability(self, start: datetime, end: datetime) -> list[dict]:
        if not self.client_id:
            return []
        raise NotImplementedError("Set MICROSOFT_CLIENT_ID/SECRET/TENANT_ID in .env")


class CalendarService:
    """Unified calendar service that dispatches to the configured provider."""

    def __init__(self):
        self.providers: dict[str, CalendarProvider] = {}
        self._init_providers()

    def _init_providers(self):
        self.providers["google"] = GoogleCalendarProvider()
        self.providers["outlook"] = OutlookCalendarProvider()
        logger.info(f"Calendar service initialized with {len(self.providers)} providers")

    def get_provider(self, name: str = "google") -> CalendarProvider:
        return self.providers.get(name, self.providers["google"])

    async def create_interview_event(self, provider: str, title: str, start: datetime,
                                     end: datetime, candidate_email: str,
                                     interviewer_email: str, description: str = "") -> dict:
        cal = self.get_provider(provider)
        return await cal.create_event(
            title=title, start=start, end=end,
            attendees=[candidate_email, interviewer_email],
            description=description,
        )

    async def cancel_interview_event(self, provider: str, event_id: str) -> bool:
        cal = self.get_provider(provider)
        return await cal.delete_event(event_id)

    async def reschedule_interview_event(self, provider: str, event_id: str,
                                         new_start: datetime, new_end: datetime) -> dict:
        cal = self.get_provider(provider)
        return await cal.update_event(event_id, start=new_start, end=new_end)


# Singleton
calendar_service = CalendarService()
