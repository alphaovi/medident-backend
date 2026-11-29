import { ILiabilitySource, LiabilitySource } from "./liabilitySource.model.js";

const escapeRegex = (val: string) =>
  val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const createSourceIntoDB = async (payload: Partial<ILiabilitySource>) => {
  const name = String(payload.sourceName || "").trim();
  if (!name) throw new Error("Source name is required");

  const existing = await LiabilitySource.findOne({
    sourceName: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  });
  if (existing) {
    throw new Error(`Liability source "${name}" already exists`);
  }

  return await LiabilitySource.create({
    sourceName: name,
    description: payload.description?.trim() || "",
    isActive: payload.isActive ?? true,
  });
};

const getAllSourcesFromDB = async (query: Record<string, unknown> = {}) => {
  const filter: Record<string, unknown> = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }
  return await LiabilitySource.find(filter).sort({ createdAt: -1 });
};

const updateSourceIntoDB = async (
  id: string,
  payload: Partial<ILiabilitySource>
) => {
  if (payload.sourceName) {
    const name = payload.sourceName.trim();
    const duplicate = await LiabilitySource.findOne({
      _id: { $ne: id },
      sourceName: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
    });
    if (duplicate) {
      throw new Error(`Liability source "${name}" already exists`);
    }
    payload.sourceName = name;
  }

  return await LiabilitySource.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });
};

const deleteSourceFromDB = async (id: string) => {
  return await LiabilitySource.findByIdAndDelete(id);
};

export const LiabilitySourceService = {
  createSourceIntoDB,
  getAllSourcesFromDB,
  updateSourceIntoDB,
  deleteSourceFromDB,
};