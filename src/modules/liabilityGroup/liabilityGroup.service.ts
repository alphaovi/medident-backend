import { ILiabilityGroup } from "./liabilityGroup.interface.js";
import { LiabilityGroup } from "./liabilityGroup.model.js";
import { LiabilitySubgroup } from "../liabilitySubgroup/liabilitySubgroup.model.js";

const createLiabilityGroupIntoDB = async (payload: ILiabilityGroup) => {
  const existing = await LiabilityGroup.findOne({
    groupName: { $regex: new RegExp(`^${payload.groupName.trim()}$`, "i") },
  });

  if (existing) {
    throw new Error(`Liability group "${payload.groupName}" already exists`);
  }

  return await LiabilityGroup.create(payload);
};

const getAllLiabilityGroupsFromDB = async (
  query: Record<string, unknown> = {}
) => {
  const filter: Record<string, unknown> = {};

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }

  if (typeof query.searchTerm === "string" && query.searchTerm.trim()) {
    filter.groupName = { $regex: query.searchTerm.trim(), $options: "i" };
  }

  return await LiabilityGroup.find(filter).sort({ createdAt: -1 });
};

const getSingleLiabilityGroupFromDB = async (id: string) => {
  return await LiabilityGroup.findById(id);
};

const updateLiabilityGroupIntoDB = async (
  id: string,
  payload: Partial<ILiabilityGroup>
) => {
  if (payload.groupName) {
    const duplicate = await LiabilityGroup.findOne({
      _id: { $ne: id },
      groupName: { $regex: new RegExp(`^${payload.groupName.trim()}$`, "i") },
    });

    if (duplicate) {
      throw new Error(`Liability group "${payload.groupName}" already exists`);
    }
  }

  return await LiabilityGroup.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });
};

const deleteLiabilityGroupFromDB = async (id: string) => {
  const hasSubgroups = await LiabilitySubgroup.exists({ groupId: id });
  if (hasSubgroups) {
    throw new Error(
      "Cannot delete this Liability Group because it has associated Sub-Groups."
    );
  }
  return await LiabilityGroup.findByIdAndDelete(id);
};

export const LiabilityGroupService = {
  createLiabilityGroupIntoDB,
  getAllLiabilityGroupsFromDB,
  getSingleLiabilityGroupFromDB,
  updateLiabilityGroupIntoDB,
  deleteLiabilityGroupFromDB,
};