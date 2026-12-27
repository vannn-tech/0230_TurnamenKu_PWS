module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      nama: { type: DataTypes.STRING(100), allowNull: false },
      email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
      password_hash: { type: DataTypes.STRING(60), allowNull: false },
      peran: { type: DataTypes.ENUM("panitia", "peserta"), allowNull: false },
      dibuat_pada: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    },
    { tableName: "users", timestamps: false }
  );

  User.associate = (models) => {
    User.hasMany(models.RefreshToken, { foreignKey: "user_id", as: "sesi", onDelete: "CASCADE" });
    User.hasMany(models.Turnamen, { foreignKey: "panitia_id", as: "turnamen", onDelete: "RESTRICT" });
    User.hasMany(models.Pengumuman, { foreignKey: "penulis_id", as: "pengumuman", onDelete: "RESTRICT" });
  };

  return User;
};
