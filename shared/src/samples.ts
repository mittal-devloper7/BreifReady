export interface SampleRequest {
  id: string;
  label: string;
  text: string;
}

export const SAMPLE_REQUESTS: readonly SampleRequest[] = [
  {
    id: "cafe-website",
    label: "Café Website",
    text: "Hey, we need a modern website quickly for our café. Keep it simple and mobile-friendly. Customers should see our menu and find our location easily. Let's launch before the holiday rush.",
  },
  {
    id: "landing-page-redesign",
    label: "Landing Page Redesign",
    text: "Hi! Can you redesign our landing page to look cleaner and simple ASAP? We want it to feel more professional and user-friendly so visitors trust us and click the contact button.",
  },
  {
    id: "salon-booking-app",
    label: "Salon Booking App",
    text: "Need a basic booking app for our salon by next month. Keep it affordable and scalable for our staff. Clients should pick a service and time slot without calling us.",
  },
] as const;
