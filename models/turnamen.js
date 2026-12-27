module.exports = (sequelize, DataTypes) => {
  const Turnamen = sequelize.define(
    "Turnamen",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      panitia_id: { type: DataTypes.INTEGER, allowNull: false },
      nama: { type: DataTypes.STRING(100), allowNull: false },
      cabang: { type: DataTypes.STRING(50), allowNull: false },
      lokasi: { type: DataTypes.STRING(150), allowNull: false },
      tanggal_mulai: { type: DataTypes.DATEONLY, allowNull: false },
      tanggal_selesai: { type: DataTypes.DATEONLY, allowNull: false },
      deskripsi: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM("akan_datang", "berlangsung", "selesai"),
        allowNull: false,
        defaultValue: "akan_datang"
      }
    },
    {
      tableName: "turnamen",
      timestamps: false,
      indexes: [{ fields: ["panitia_id"] }, { fields: ["nama"] }, { fields: ["cabang"] }]
    }
  );

  Turnamen.associate = (models) => {
    Turnamen.belongsTo(models.User, { foreignKey: "panitia_id", as: "panitia", onDelete: "RESTRICT" });
    Turnamen.hasMany(models.Tim, { foreignKey: "turnamen_id", as: "tim", onDelete: "CASCADE" });
    Turnamen.hasMany(models.Pertandingan, { foreignKey: "turnamen_id", as: "pertandingan", onDelete: "CASCADE" });
    Turnamen.hasMany(models.Pengumuman, { foreignKey: "turnamen_id", as: "pengumuman", onDelete: "CASCADE" });
  };

  return Turnamen;
};
