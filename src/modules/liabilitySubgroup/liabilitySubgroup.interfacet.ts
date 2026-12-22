import { Document, Types } from "mongoose";

export type ILiabilitySubgroup = {
  groupId: Types.ObjectId;
  subGroupName: string;
  description?: string;
  isActive?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type ILiabilitySubgroupDocument = ILiabilitySubgroup & Document;