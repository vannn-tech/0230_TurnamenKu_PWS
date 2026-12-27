module.exports = (sequelize, DataTypes) => {
  const Pertandingan = sequelize.define(
    "Pertandingan",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      turnamen_id: { type: DataTypes.INTEGER, allowNull: false },
      tim_a_id: { type: DataTypes.INTEGER, allowNull: false },
      tim_b_id: { type: DataTypes.INTEGER, allowNull: false },
      jadwal: { type: DataTypes.DATE, allowNull: false },
      lokasi: { type: DataTypes.STRING(150), allowNull: true },
      putaran: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 1 },
      skor_a: { type: DataTypes.SMALLINT, allowNull: true },
      skor_b: { type: DataTypes.SMALLINT, allowNull: true },
      status: {
        type: DataTypes.ENUM("terjadwal", "selesai", "ditunda"),
        allowNull: false,
        defaultValue: "terjadwal"
      }
    },
    {
      tableName: "pertandingan",
      timestamps: false,
      indexes: [{ fields: ["turnamen_id"] }, { fields: ["tim_a_id"] }, { fields: ["tim_b_id"] }]
    }
  );

  Pertandingan.associate = (models) => {
    Pertandingan.belongsTo(models.Turnamen, { foreignKey: "turnamen_id", as: "turnamen", onDelete: "CASCADE" });
    Pertandingan.belongsTo(models.Tim, { foreignKey: "tim_a_id", as: "tim_a", onDelete: "CASCADE" });
    Pertandingan.belongsTo(models.Tim, { foreignKey: "tim_b_id", as: "tim_b", onDelete: "CASCADE" });
  };

  return Pertandingan;
};
