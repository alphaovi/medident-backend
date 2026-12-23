import mongoose from "mongoose";
import { Loan } from "./loan.model.js";
import { ILoan, ILoanPayment } from "./loan.interface.js";
import {
  BanksDetailModel,
  BankTransactionModel,
} from "../banksDetail/banksDetail.model.js";

const generateLoanCode = () => {
  const random = Math.floor(100000 + Math.random() * 900000);
  return `LN-${random}`;
};

const createLoanIntoDB = async (payload: Partial<ILoan>) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const bank = await BanksDetailModel.findById(payload.bankAccount).session(
      session
    );
    if (!bank) {
      throw new Error("Selected bank account not found!");
    }

    const loanAmount = Number(payload.amount || 0);
    if (bank.currentBalance < loanAmount) {
      throw new Error(
        `Insufficient balance in ${bank.bankName} (Available: ৳${bank.currentBalance})`
      );
    }

    const loanCode = payload.loanCode || generateLoanCode();

    // ১. লোন ডকুমেন্ট তৈরি
    const [createdLoan] = await Loan.create(
      [
        {
          ...payload,
          loanCode,
          amount: loanAmount,
          paidAmount: 0,
          dueAmount: loanAmount,
          status: "Running",
          paymentHistory: [],
        },
      ],
      { session }
    );

    // ২. ব্যাংক থেকে টাকা মাইনাস
    bank.currentBalance = Number(bank.currentBalance) - loanAmount;
    await bank.save({ session });

    // ৩. BankTransactionModel কালেকশনে আউট (out) এন্ট্রি
    await BankTransactionModel.create(
      [
        {
          bankAccount: bank._id,
          type: "loan",
          direction: "out",
          amount: loanAmount,
          date: createdLoan.date || new Date(),
          fromAccount: bank._id,
          toAccount: null,
          referenceId: createdLoan._id,
          note: `Loan given to ${createdLoan.borrowerName} (${createdLoan.loanType}) - ${loanCode}`,
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();
    return createdLoan;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

const getAllLoansFromDB = async (query: Record<string, unknown> = {}) => {
  const filter: Record<string, unknown> = {};
  if (query.loanType) filter.loanType = query.loanType;
  if (query.status) filter.status = query.status;

  return Loan.find(filter)
    .populate("employee", "name email phone")
    .populate("givenByUser", "name email")
    .populate("bankAccount", "bankName accountName accountNo currentBalance")
    .populate("paymentHistory.receivedByUser", "name email")
    .populate("paymentHistory.bankAccount", "bankName accountName accountNo")
    .sort({ createdAt: -1 });
};

const getSingleLoanFromDB = async (id: string) => {
  const loan = await Loan.findById(id)
    .populate("employee", "name email phone")
    .populate("givenByUser", "name email")
    .populate("bankAccount", "bankName accountName accountNo currentBalance")
    .populate("paymentHistory.receivedByUser", "name email")
    .populate("paymentHistory.bankAccount", "bankName accountName accountNo");

  if (!loan) throw new Error("Loan not found!");
  return loan;
};

const updateLoanIntoDB = async (id: string, payload: Partial<ILoan>) => {
  const loan = await Loan.findById(id);
  if (!loan) throw new Error("Loan not found!");

  if (payload.amount !== undefined) {
    const newAmount = Number(payload.amount);
    if (newAmount < loan.paidAmount) {
      throw new Error("Loan amount cannot be less than already paid amount!");
    }
    loan.amount = newAmount;
    loan.dueAmount = Math.max(0, newAmount - loan.paidAmount);
    loan.status = loan.dueAmount === 0 ? "Paid" : "Running";
  }

  if (payload.date) loan.date = new Date(payload.date);
  if (payload.loanType) loan.loanType = payload.loanType;
  if (payload.employee !== undefined) loan.employee = payload.employee;
  if (payload.borrowerName) loan.borrowerName = payload.borrowerName;
  if (payload.companyAddress !== undefined)
    loan.companyAddress = payload.companyAddress;
  if (payload.note !== undefined) loan.note = payload.note;

  await loan.save();
  return loan;
};

const addLoanPaymentIntoDB = async (
  loanId: string,
  paymentPayload: ILoanPayment
) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const loan = await Loan.findById(loanId).session(session);
    if (!loan) throw new Error("Loan not found!");

    const payAmount = Number(paymentPayload.amount || 0);
    if (payAmount <= 0) {
      throw new Error("Payment amount must be greater than 0!");
    }
    if (payAmount > loan.dueAmount) {
      throw new Error(`Payment cannot exceed due amount (৳${loan.dueAmount})!`);
    }

    // ১. লোনের পেমেন্ট হিস্ট্রি ও ডিউ আপডেট
    loan.paymentHistory.unshift({
      date: paymentPayload.date ? new Date(paymentPayload.date) : new Date(),
      amount: payAmount,
      receivedByUser: paymentPayload.receivedByUser,
      bankAccount: paymentPayload.bankAccount,
      note: paymentPayload.note || "",
      createdAt: new Date(),
    });
    loan.paidAmount = Number(loan.paidAmount) + payAmount;
    loan.dueAmount = Math.max(0, Number(loan.amount) - loan.paidAmount);
    loan.status = loan.dueAmount === 0 ? "Paid" : "Running";
    await loan.save({ session });

    // ২. যদি ব্যাংক অ্যাকাউন্ট সিলেক্ট করা থাকে তবে ব্যালেন্স যোগ + BankTransactionModel এন্ট্রি
    if (paymentPayload.bankAccount) {
      const bank = await BanksDetailModel.findById(
        paymentPayload.bankAccount
      ).session(session);
      if (!bank) throw new Error("Deposit bank account not found!");

      bank.currentBalance = Number(bank.currentBalance) + payAmount;
      await bank.save({ session });

      await BankTransactionModel.create(
        [
          {
            bankAccount: bank._id,
            type: "loan_repayment",
            direction: "in",
            amount: payAmount,
            date: paymentPayload.date
              ? new Date(paymentPayload.date)
              : new Date(),
            fromAccount: null,
            toAccount: bank._id,
            referenceId: loan._id,
            note: `Loan repayment from ${loan.borrowerName} - ${loan.loanCode}`,
          },
        ],
        { session }
      );
    }

    await session.commitTransaction();
    session.endSession();
    return loan;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

const deleteLoanFromDB = async (id: string) => {
  const deleted = await Loan.findByIdAndDelete(id);
  if (!deleted) throw new Error("Loan not found!");
  return deleted;
};

export const LoanService = {
  createLoanIntoDB,
  getAllLoansFromDB,
  getSingleLoanFromDB,
  updateLoanIntoDB,
  addLoanPaymentIntoDB,
  deleteLoanFromDB,
};