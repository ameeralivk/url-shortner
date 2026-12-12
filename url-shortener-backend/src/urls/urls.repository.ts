import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import type {
  CreateUrlData,
  IUrlsRepository,
  PaginatedResult,
} from './interfaces/urls-repository.interface.js';
import { Url, UrlDocument } from './schemas/url.schema.js';

@Injectable()
export class UrlsRepository implements IUrlsRepository {
  constructor(@InjectModel(Url.name) private readonly urlModel: Model<Url>) {}

  async create(data: CreateUrlData): Promise<UrlDocument> {
    const created = new this.urlModel(data);
    return created.save();
  }

  async existsByShortCode(shortCode: string): Promise<boolean> {
    const count = await this.urlModel.countDocuments({ shortCode }).exec();
    return count > 0;
  }

  async findByUserIdPaginated(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<UrlDocument>> {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.urlModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.urlModel.countDocuments({ userId }).exec(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 0,
    };
  }

  async findByIdAndUserId(id: string, userId: string): Promise<UrlDocument | null> {
    if (!isValidObjectId(id)) {
      return null;
    }
    return this.urlModel.findOne({ _id: id, userId }).exec();
  }

  async findByShortCode(shortCode: string): Promise<UrlDocument | null> {
    return this.urlModel.findOne({ shortCode }).exec();
  }

  async deleteByIdAndUserId(id: string, userId: string): Promise<boolean> {
    if (!isValidObjectId(id)) {
      return false;
    }
    const result = await this.urlModel.deleteOne({ _id: id, userId }).exec();
    return result.deletedCount > 0;
  }

  async incrementClicks(id: string): Promise<void> {
    await this.urlModel.updateOne({ _id: id }, { $inc: { clicks: 1 } }).exec();
  }
}
