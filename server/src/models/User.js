const { Schema, model } = require('mongoose');

const UserSchema = new Schema(
  {
    name: { type: String, trim: true, default: '' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

UserSchema.methods.toPublic = function () {
  return { id: this._id.toString(), name: this.name, email: this.email };
};

module.exports = model('User', UserSchema);
