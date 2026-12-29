import type { RequestHandler } from "express";
import { z } from "zod";
import { parse } from "../../utils/validate";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Enter a valid email address").max(120),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
});

// The assignment fixes the collection design, so messages are not stored in a new
// collection. A real deployment would forward this to an email service.
export const postContact: RequestHandler = async (req, res) => {
  const { email } = parse(contactSchema, req.body);
  console.log(`[contact] new message received from ${email}`);
  res.status(201).json({ message: "Message received. We will get back to you soon." });
};