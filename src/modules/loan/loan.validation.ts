import { z } from "zod";

const createLoanZodSchema = z.object({
  body: z
    .object({
      date: z.string().optional(),
      loanType: z.enum(["employee", "company"]),
      employee: z.string().optional().nullable(),
      borrowerName: z.string().min(1, "Borrower name is required"),
      companyAddress: z.string().optional(),
      amount: z.number().positive("Amount must be greater than 0"),
      note: z.string().optional(),
      givenByUser: z.string().min(1, "User is required"),
      bankAccount: z.string().min(1, "Bank account is required"),
    })
    .refine(
      (data) => (data.loanType === "employee" ? Boolean(data.employee) : true),
      { message: "Employee ID is required for employee loan", path: ["employee"] }
    ),
});

const updateLoanZodSchema = z.object({
  body: z.object({
    date: z.string().optional(),
    loanType: z.enum(["employee", "company"]).optional(),
    employee: z.string().optional().nullable(),
    borrowerName: z.string().min(1).optional(),
    companyAddress: z.string().optional(),
    amount: z.number().positive().optional(),
    note: z.string().optional(),
  }),
});

const addLoanPaymentZodSchema = z.object({
  body: z.object({
    date: z.string().optional(),
    amount: z.number().positive("Payment amount must be greater than 0"),
    receivedByUser: z.string().optional(),
    bankAccount: z.string().optional(),
    note: z.string().optional(),
  }),
});

export const LoanValidation = {
  createLoanZodSchema,
  updateLoanZodSchema,
  addLoanPaymentZodSchema,
};