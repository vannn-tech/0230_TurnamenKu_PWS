module.exports = (sequelize, DataTypes) => {
  const RefreshToken = sequelize.define(
    "RefreshToken",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      // Hanya hash SHA-256 yang disimpan; token asli tidak pernah masuk database (REQ-SEC-3)
      token_hash: { type: DataTypes.CHAR(64), allowNull: false, unique: true },
      kedaluwarsa_pada: { type: DataTypes.DATE, allowNull: false },
      dicabut_pada: { type: DataTypes.DATE, allowNull: true }
    },
    { tableName: "refresh_tokens", timestamps: false }
  );

  RefreshToken.associate = (models) => {
    RefreshToken.belongsTo(models.User, { foreignKey: "user_id", as: "user", onDelete: "CASCADE" });
  };

  return RefreshToken;
};
