from abc import ABC, abstractmethod

from pydantic import BaseModel


class Provider(ABC):
    @abstractmethod
    async def structured(
        self, prompt: str, messages: list[dict], schema: type[BaseModel], model: str
    ) -> BaseModel:
        """Buffered structured completion, validated before release."""

    async def classify(self, prompt, messages, schema, model):
        return await self.structured(prompt, messages, schema, model)

    async def converse(self, prompt, messages, schema, model):
        return await self.structured(prompt, messages, schema, model)
