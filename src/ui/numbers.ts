/** True for a bare reading such as "26.1°C", "£1,643" or "10.0°C → 25°C", which takes the number font. */
export const isReading = (text: string) => /\d/.test(text) && /^[\d\s£%°C.,+−→-]+$/.test(text);
