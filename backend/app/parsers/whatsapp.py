import re
from datetime import datetime
from typing import List, Optional

from ..models.message import Message


class WhatsAppParser:
    """Parser for WhatsApp chat export files."""
    
    _DATE = r'(\d{1,2}/\d{1,2}/\d{2,4})'
    # 24-hour, or 12-hour with AM/PM (iOS puts a narrow no-break space before it)
    _TIME = r'(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp]\.?\s?[Mm]\.?)?)'

    # "M/D/YY, HH:MM - Author: message" and "[DD/MM/YY, HH:MM:SS] Author: message"
    MESSAGE_PATTERN_DASH = re.compile(rf'^{_DATE},\s+{_TIME}\s+-\s+(.+?):\s+(.+)$')
    MESSAGE_PATTERN_BRACKET = re.compile(rf'^\[{_DATE},\s+{_TIME}\]\s+(.+?):\s+(.+)$')
    SYSTEM_PATTERN_DASH = re.compile(rf'^{_DATE},\s+{_TIME}\s+-\s+(.+)$')
    SYSTEM_PATTERN_BRACKET = re.compile(rf'^\[{_DATE},\s+{_TIME}\]\s+(.+)$')

    # Whole message only: these words also appear in normal sentences.
    MEDIA_PATTERN = re.compile(
        r'<?(?:(?:media|image|video|audio|sticker|gif|document|contact card) omitted'
        r'|media omessi|media non incluso|immagine omessa|video omesso|audio omesso'
        r'|sticker omesso|gif omessa|documento omesso|scheda contatto omessa'
        r'|file multimediale omesso)>?'
        r'|.* (?:document omitted|documento omesso)'
    )

    # iOS writes this notice as if the group itself had sent it.
    ENCRYPTION_NOTICES = (
        'messages and calls are end-to-end encrypted',
        'i messaggi e le chiamate sono crittografat',
    )

    SYSTEM_KEYWORDS = [
        'created group',
        'added',
        'removed',
        'left',
        'changed',
        'Messages and calls are end-to-end encrypted',
        'changed the subject',
        'changed this group\'s icon',
        'deleted this group\'s icon',
        # Italian keywords
        'ha creato questo gruppo',
        'ti ha aggiunto',
        'ha abbandonato',
        'ha rimosso',
        'ha modificato',
        'crittografati end-to-end',
        'crittografate end-to-end',
    ]
    
    def __init__(self):
        self.messages: List[Message] = []
        self.current_message: Optional[Message] = None
    
    def parse(self, content: str) -> List[Message]:
        """
        Parse WhatsApp chat export content.
        
        Args:
            content: The raw text content of the WhatsApp export
            
        Returns:
            List of parsed Message objects
        """
        self.messages = []
        self.current_message = None
        
        lines = content.split('\n')
        month_first = self._is_month_first(lines)

        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Remove invisible characters (like \u200e left-to-right mark)
            line = self._clean(line)
            
            # Try both message patterns
            message_match = self.MESSAGE_PATTERN_DASH.match(line) or self.MESSAGE_PATTERN_BRACKET.match(line)
            system_match = self.SYSTEM_PATTERN_DASH.match(line) or self.SYSTEM_PATTERN_BRACKET.match(line)
            
            match = message_match or system_match
            timestamp = match and self._parse_datetime(match[1], match[2], month_first)
            if match and not timestamp:
                message_match = system_match = None  # impossible date: plain text

            if message_match and message_match[4].lower().startswith(self.ENCRYPTION_NOTICES):
                message_match, system_text = None, message_match[4]
            elif system_match:
                system_text = system_match[3]

            if message_match:
                # Save previous message if exists
                if self.current_message:
                    self.messages.append(self.current_message)

                # Parse new message
                author, content = message_match[3], message_match[4]
                is_media = bool(self.MEDIA_PATTERN.fullmatch(content.strip().lower()))

                self.current_message = Message(
                    timestamp=timestamp,
                    author=author.strip(),
                    content=content if not is_media else '',
                    is_system=False,
                    is_media=is_media
                )
            
            elif system_match:
                # Save previous message if exists
                if self.current_message:
                    self.messages.append(self.current_message)
                    self.current_message = None
                
                # Parse system message
                is_system = (system_text.lower().startswith(self.ENCRYPTION_NOTICES)
                             or any(keyword in system_text for keyword in self.SYSTEM_KEYWORDS))
                
                if is_system:
                    # Extract author if possible (e.g., "Puccio added you")
                    author_match = re.match(r'^([^:]+?)\s+(added|removed|created|left|changed)', system_text)
                    author = author_match.group(1).strip() if author_match else 'System'
                    
                    self.messages.append(Message(
                        timestamp=timestamp,
                        author=author,
                        content=system_text,
                        is_system=True,
                        is_media=False
                    ))
            
            elif self.current_message:
                # Continuation of previous message (multi-line)
                if self.current_message.content:
                    self.current_message.content += '\n' + line
                else:
                    self.current_message.content = line
        
        # Don't forget the last message
        if self.current_message:
            self.messages.append(self.current_message)
        
        return self.messages
    
    @staticmethod
    def _clean(line: str) -> str:
        """Strip the invisible direction marks WhatsApp adds."""
        return re.sub('[\u200e\u200f\u202a\u202c]', '', line.strip()).strip()

    def _is_month_first(self, lines: List[str]) -> bool:
        """One date order per export: the first unambiguous date decides it."""
        for line in lines:
            header = re.match(r'\[?(\d{1,2})/(\d{1,2})/\d{2,4},', self._clean(line))
            if header:
                if int(header[1]) > 12:
                    return False
                if int(header[2]) > 12:
                    return True
        return False  # nothing to go on: day first (European)

    def _parse_datetime(self, date_str: str, time_str: str, month_first: bool) -> Optional[datetime]:
        first, second, year = map(int, date_str.split('/'))
        month, day = (first, second) if month_first else (second, first)
        if year < 100:
            year += 2000 if year <= 50 else 1900

        hour, minute = map(int, re.findall(r'\d+', time_str)[:2])
        half = re.search(r'[AaPp](?=\.?\s?[Mm])', time_str)
        if half:
            hour = hour % 12 + (12 if half[0] in 'Pp' else 0)

        try:
            return datetime(year, month, day, hour, minute)
        except ValueError:
            return None
