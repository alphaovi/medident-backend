import { Document } from "mongoose";

export type ILiabilityGroup = {
  groupName: string;
  description?: string;
  isActive?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type ILiabilityGroupDocument = ILiabilityGroup & Document;