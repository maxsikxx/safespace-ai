class ServiceError(Exception):
    def __init__(self, code: str, message: str, status: int = 503):
        self.code, self.message, self.status = code, message, status
        super().__init__(code)


DISABLED = "Жасанды интеллект қызметі әзірге қосылмаған."
UNAVAILABLE = "Қызмет уақытша қолжетімсіз. Біраздан кейін қайталап көріңіз."
