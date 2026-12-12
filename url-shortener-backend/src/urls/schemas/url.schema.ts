import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Url {
  @Prop({ required: true, trim: true })
  originalUrl: string;

  @Prop({ required: true, unique: true })
  shortCode: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ default: 0 })
  clicks: number;

  createdAt: Date;
  updatedAt: Date;
}

export type UrlDocument = HydratedDocument<Url>;

export const UrlSchema = SchemaFactory.createForClass(Url);

UrlSchema.index({ userId: 1, createdAt: -1 });
