import { LiabilityGroup } from "../liabilityGroup/liabilityGroup.model.js";
import { ILiabilitySubgroup } from "./liabilitySubgroup.interface.js";
import { LiabilitySubgroup } from "./liabilitySubgroup.model.js";

const createLiabilitySubgroupIntoDB = async (payload: ILiabilitySubgroup) => {
  const parentGroup = await LiabilityGroup.findById(payload.groupId);
  if (!parentGroup) {
    throw new Error("Referenced Liability Group does not exist");
  }

  const existing = await LiabilitySubgroup.findOne({
    groupId: payload.groupId,
    subGroupName: {
      $regex: new RegExp(`^${payload.subGroupName.trim()}$`, "i"),
    },
  });

  if (existing) {
    throw new Error(
      `Sub-group "${payload.subGroupName}" already exists under "${parentGroup.groupName}"`
    );
  }

  const created = await LiabilitySubgroup.create(payload);
  return await created.populate("groupId", "groupName isActive");
};

const getAllLiabilitySubgroupsFromDB = async (
  query: Record<string, unknown> = {}
) => {
  const filter: Record<string, unknown> = {};

  if (typeof query.groupId === "string" && query.groupId.trim()) {
    filter.groupId = query.groupId.trim();
  }

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }

  if (typeof query.searchTerm === "string" && query.searchTerm.trim()) {
    filter.subGroupName = { $regex: query.searchTerm.trim(), $options: "i" };
  }

  return await LiabilitySubgroup.find(filter)
    .populate("groupId", "groupName isActive")
    .sort({ createdAt: -1 });
};

const getSingleLiabilitySubgroupFromDB = async (id: string) => {
  return await LiabilitySubgroup.findById(id).populate(
    "groupId",
    "groupName description isActive"
  );
};

const getSubgroupsByGroupIdFromDB = async (groupId: string) => {
  return await LiabilitySubgroup.find({ groupId })
    .populate("groupId", "groupName isActive")
    .sort({ subGroupName: 1 });
};

const updateLiabilitySubgroupIntoDB = async (
  id: string,
  payload: Partial<ILiabilitySubgroup>
) => {
  const currentDoc = await LiabilitySubgroup.findById(id);
  if (!currentDoc) {
    return null;
  }

  const targetGroupId = payload.groupId || currentDoc.groupId;
  const targetSubGroupName = payload.subGroupName || currentDoc.subGroupName;

  if (payload.groupId) {
    const parentGroup = await LiabilityGroup.findById(payload.groupId);
    if (!parentGroup) {
      throw new Error("Referenced Liability Group does not exist");
    }
  }

  if (payload.groupId || payload.subGroupName) {
    const duplicate = await LiabilitySubgroup.findOne({
      _id: { $ne: id },
      groupId: targetGroupId,
      subGroupName: {
        $regex: new RegExp(`^${targetSubGroupName.trim()}$`, "i"),
      },
    });

    if (duplicate) {
      throw new Error(
        `Sub-group "${targetSubGroupName}" already exists in this group`
      );
    }
  }

  return await LiabilitySubgroup.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).populate("groupId", "groupName isActive");
};

const deleteLiabilitySubgroupFromDB = async (id: string) => {
  return await LiabilitySubgroup.findByIdAndDelete(id);
};

export const LiabilitySubgroupService = {
  createLiabilitySubgroupIntoDB,
  getAllLiabilitySubgroupsFromDB,
  getSingleLiabilitySubgroupFromDB,
  getSubgroupsByGroupIdFromDB,
  updateLiabilitySubgroupIntoDB,
  deleteLiabilitySubgroupFromDB,
};