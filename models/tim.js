module.exports = (sequelize, DataTypes) => {
  const Tim = sequelize.define(
    "Tim",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      turnamen_id: { type: DataTypes.INTEGER, allowNull: false },
      nama: { type: DataTypes.STRING(60), allowNull: false },
      singkatan: { type: DataTypes.STRING(5), allowNull: false },
      asal_instansi: { type: DataTypes.STRING(100), allowNull: false },
      nama_manajer: { type: DataTypes.STRING(100), allowNull: false },
      kontak: { type: DataTypes.STRING(20), allowNull: true }
    },
    {
      tableName: "tim",
      timestamps: false,
      // Nama tim unik dalam satu turnamen (REQ-TIM-2)
      indexes: [
        { unique: true, fields: ["turnamen_id", "nama"], name: "tim_turnamen_nama_unik" },
        { fields: ["turnamen_id"] }
      ]
    }
  );

  Tim.associate = (models) => {
    Tim.belongsTo(models.Turnamen, { foreignKey: "turnamen_id", as: "turnamen", onDelete: "CASCADE" });
    Tim.hasMany(models.Pemain, { foreignKey: "tim_id", as: "pemain", onDelete: "CASCADE" });
    Tim.hasMany(models.Pertandingan, { foreignKey: "tim_a_id", as: "pertandingan_sebagai_a", onDelete: "CASCADE" });
    Tim.hasMany(models.Pertandingan, { foreignKey: "tim_b_id", as: "pertandingan_sebagai_b", onDelete: "CASCADE" });
  };

  return Tim;
};
