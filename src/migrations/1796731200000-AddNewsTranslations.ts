import { MigrationInterface, QueryRunner, TypeOrmMigration } from "@xtaskjs/typeorm";

@TypeOrmMigration({ dataSourceName: "default" })
export class AddNewsTranslations1796731200000 implements MigrationInterface {
  name = "AddNewsTranslations1796731200000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE news ADD COLUMN translations jsonb NOT NULL DEFAULT '{}'::jsonb");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE news DROP COLUMN translations");
  }
}
