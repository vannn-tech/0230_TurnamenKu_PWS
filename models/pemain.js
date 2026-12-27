module.exports = (sequelize, DataTypes) => {
  const Pemain = sequelize.define(
    "Pemain",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      tim_id: { type: DataTypes.INTEGER, allowNull: false },
      nama: { type: DataTypes.STRING(80), allowNull: false },
      nomor_punggung: { type: DataTypes.SMALLINT, allowNull: false },
      posisi: { type: DataTypes.STRING(50), allowNull: true },
      aktif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    },
    {
      tableName: "pemain",
      timestamps: false,
      // Nomor punggung unik dalam satu tim (REQ-PMN-2)
      indexes: [
        { unique: true, fields: ["tim_id", "nomor_punggung"], name: "pemain_tim_nomor_unik" },
        { fields: ["tim_id"] }
      ]
    }
  );

  Pemain.associate = (models) => {
    Pemain.belongsTo(models.Tim, { foreignKey: "tim_id", as: "tim", onDelete: "CASCADE" });
  };

  return Pemain;
};
