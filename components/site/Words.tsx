'use client';
// The owner's wording (admin > Wording) for the website's own buttons and messages, in place before they draw.
import { setWords } from '@/lib/cms/words';

export default function Words({ w }: { w?: { from: string; to: string }[] }) { setWords(w || []); return null; }
