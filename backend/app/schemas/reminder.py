from pydantic import BaseModel


class ReminderPrefUpdate(BaseModel):
    reminders_enabled: bool
