module.exports = (sequelize, DataTypes) => {
  const Pengumuman = sequelize.define(
    "Pengumuman",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      turnamen_id: { type: DataTypes.INTEGER, allowNull: false },
      penulis_id: { type: DataTypes.INTEGER, allowNull: false },
      judul: { type: DataTypes.STRING(100), allowNull: false },
      isi: { type: DataTypes.STRING(1000), allowNull: false },
      dibuat_pada: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    },
    {
      tableName: "pengumuman",
      timestamps: false,
      indexes: [{ fields: ["turnamen_id"] }, { fields: ["penulis_id"] }]
    }
  );

  Pengumuman.associate = (models) => {
    Pengumuman.belongsTo(models.Turnamen, { foreignKey: "turnamen_id", as: "turnamen", onDelete: "CASCADE" });
    Pengumuman.belongsTo(models.User, { foreignKey: "penulis_id", as: "penulis", onDelete: "RESTRICT" });
  };

  return Pengumuman;
};
