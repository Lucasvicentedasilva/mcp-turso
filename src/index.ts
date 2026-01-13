#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { createClient } from "@libsql/client";

// Configuração
const TURSO_DATABASE_URL = process.env.TURSO_DATABASE_URL;
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

if (!TURSO_DATABASE_URL || !TURSO_AUTH_TOKEN) {
  console.error("❌ TURSO_DATABASE_URL e TURSO_AUTH_TOKEN são obrigatórios");
  process.exit(1);
}

// Cliente Turso
const turso = createClient({
  url: TURSO_DATABASE_URL,
  authToken: TURSO_AUTH_TOKEN,
});

// Criar servidor MCP
const server = new Server(
  {
    name: "mcp-turso-rachas",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Definir ferramentas
const tools: Tool[] = [
  {
    name: "list_tables",
    description: "Lista todas as tabelas do banco de dados Turso",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "describe_table",
    description: "Mostra a estrutura (schema) de uma tabela específica",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela a ser descrita",
        },
      },
      required: ["table"],
    },
  },
  {
    name: "execute_select",
    description: "Executa uma query SELECT (somente leitura)",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Query SQL SELECT a ser executada",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "insert_data",
    description: "Insere dados em uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        data: {
          type: "object",
          description: "Objeto com os dados a inserir (ex: {nome: 'João', idade: 25})",
        },
      },
      required: ["table", "data"],
    },
  },
  {
    name: "update_data",
    description: "Atualiza dados em uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        data: {
          type: "object",
          description: "Dados a atualizar",
        },
        where: {
          type: "string",
          description: "Condição WHERE (ex: 'id = 1')",
        },
      },
      required: ["table", "data", "where"],
    },
  },
  {
    name: "delete_data",
    description: "Deleta dados de uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        where: {
          type: "string",
          description: "Condição WHERE (ex: 'id = 1')",
        },
      },
      required: ["table", "where"],
    },
  },
  {
    name: "count_rows",
    description: "Conta o número de registros em uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        where: {
          type: "string",
          description: "Condição WHERE opcional (ex: 'status = active')",
        },
      },
      required: ["table"],
    },
  },
  {
    name: "add_column",
    description: "Adiciona uma nova coluna a uma tabela existente",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        column: {
          type: "string",
          description: "Nome da nova coluna",
        },
        type: {
          type: "string",
          description: "Tipo de dados da coluna (ex: 'TEXT', 'INTEGER', 'REAL', 'BLOB')",
        },
        nullable: {
          type: "boolean",
          description: "Se a coluna pode ser NULL (padrão: true)",
          default: true,
        },
        default_value: {
          type: "string",
          description: "Valor padrão da coluna (opcional)",
        },
      },
      required: ["table", "column", "type"],
    },
  },
  {
    name: "execute_ddl",
    description: "Executa comandos DDL (Data Definition Language) como ALTER TABLE, CREATE INDEX, etc.",
    inputSchema: {
      type: "object",
      properties: {
        sql: {
          type: "string",
          description: "Comando DDL SQL a ser executado",
        },
      },
      required: ["sql"],
    },
  },
  {
    name: "create_index",
    description: "Cria um índice em uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Nome do índice",
        },
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        column: {
          type: "string",
          description: "Nome da coluna para indexar",
        },
        unique: {
          type: "boolean",
          description: "Se o índice deve ser único (padrão: false)",
          default: false,
        },
      },
      required: ["name", "table", "column"],
    },
  },
  {
    name: "add_constraint",
    description: "Adiciona uma constraint (foreign key, check, unique) a uma tabela",
    inputSchema: {
      type: "object",
      properties: {
        table: {
          type: "string",
          description: "Nome da tabela",
        },
        constraint_name: {
          type: "string",
          description: "Nome da constraint",
        },
        constraint_type: {
          type: "string",
          description: "Tipo da constraint: 'FOREIGN KEY', 'CHECK', 'UNIQUE'",
          enum: ["FOREIGN KEY", "CHECK", "UNIQUE"],
        },
        columns: {
          type: "array",
          items: { type: "string" },
          description: "Colunas envolvidas na constraint",
        },
        referenced_table: {
          type: "string",
          description: "Tabela referenciada (para FOREIGN KEY)",
        },
        referenced_columns: {
          type: "array",
          items: { type: "string" },
          description: "Colunas referenciadas (para FOREIGN KEY)",
        },
        check_expression: {
          type: "string",
          description: "Expressão CHECK (para CHECK constraints)",
        },
      },
      required: ["table", "constraint_name", "constraint_type", "columns"],
    },
  },
  {
    name: "begin_transaction",
    description: "Inicia uma transação",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "commit_transaction",
    description: "Confirma (commit) a transação atual",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  {
    name: "rollback_transaction",
    description: "Cancela (rollback) a transação atual",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
];

// Handler para listar ferramentas
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Handler para executar ferramentas
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_tables": {
        const result = await turso.execute(
          "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        );
        return {
          content: [
            {
              type: "text",
              text: `📋 Tabelas encontradas:\n\n${result.rows
                .map((row) => `• ${row.name}`)
                .join("\n")}`,
            },
          ],
        };
      }

      case "describe_table": {
        const { table } = args as { table: string };
        const result = await turso.execute(`PRAGMA table_info(${table})`);
        
        const formatted = result.rows.map((col: any) => ({
          coluna: col.name,
          tipo: col.type,
          obrigatório: col.notnull === 1 ? "Sim" : "Não",
          padrão: col.dflt_value || "N/A",
          chave_primária: col.pk === 1 ? "✓" : "",
        }));

        return {
          content: [
            {
              type: "text",
              text: `📊 Estrutura da tabela '${table}':\n\n${JSON.stringify(
                formatted,
                null,
                2
              )}`,
            },
          ],
        };
      }

      case "execute_select": {
        const { query } = args as { query: string };
        
        // Validação de segurança
        if (!query.trim().toLowerCase().startsWith("select")) {
          throw new Error("Apenas queries SELECT são permitidas");
        }

        const result = await turso.execute(query);
        return {
          content: [
            {
              type: "text",
              text: `✅ ${result.rows.length} registro(s) encontrado(s):\n\n${JSON.stringify(
                result.rows,
                null,
                2
              )}`,
            },
          ],
        };
      }

      case "insert_data": {
        const { table, data } = args as { table: string; data: Record<string, any> };
        
        const columns = Object.keys(data).join(", ");
        const placeholders = Object.keys(data).map(() => "?").join(", ");
        const values = Object.values(data);

        const result = await turso.execute({
          sql: `INSERT INTO ${table} (${columns}) VALUES (${placeholders})`,
          args: values,
        });

        return {
          content: [
            {
              type: "text",
              text: `✅ Dados inseridos com sucesso na tabela '${table}'!\nID gerado: ${result.lastInsertRowid}`,
            },
          ],
        };
      }

      case "update_data": {
        const { table, data, where } = args as {
          table: string;
          data: Record<string, any>;
          where: string;
        };

        const setClause = Object.keys(data)
          .map((key) => `${key} = ?`)
          .join(", ");
        const values = Object.values(data);

        const result = await turso.execute({
          sql: `UPDATE ${table} SET ${setClause} WHERE ${where}`,
          args: values,
        });

        return {
          content: [
            {
              type: "text",
              text: `✅ ${result.rowsAffected} registro(s) atualizado(s) na tabela '${table}'`,
            },
          ],
        };
      }

      case "delete_data": {
        const { table, where } = args as { table: string; where: string };

        const result = await turso.execute(
          `DELETE FROM ${table} WHERE ${where}`
        );

        return {
          content: [
            {
              type: "text",
              text: `✅ ${result.rowsAffected} registro(s) deletado(s) da tabela '${table}'`,
            },
          ],
        };
      }

      case "count_rows": {
        const { table, where } = args as { table: string; where?: string };
        
        const sql = where
          ? `SELECT COUNT(*) as total FROM ${table} WHERE ${where}`
          : `SELECT COUNT(*) as total FROM ${table}`;

        const result = await turso.execute(sql);
        const total = result.rows[0].total;

        return {
          content: [
            {
              type: "text",
              text: `📊 A tabela '${table}' possui ${total} registro(s)${
                where ? ` que atendem: ${where}` : ""
              }`,
            },
          ],
        };
      }

      case "add_column": {
        const { table, column, type, nullable = true, default_value } = args as {
          table: string;
          column: string;
          type: string;
          nullable?: boolean;
          default_value?: string;
        };

        // Construir a query ALTER TABLE
        let sql = `ALTER TABLE ${table} ADD COLUMN ${column} ${type}`;
        
        if (!nullable) {
          sql += " NOT NULL";
        }
        
        if (default_value !== undefined) {
          sql += ` DEFAULT ${default_value}`;
        }

        await turso.execute(sql);

        return {
          content: [
            {
              type: "text",
              text: `✅ Coluna '${column}' (${type}${!nullable ? ' NOT NULL' : ''}${default_value ? ` DEFAULT ${default_value}` : ''}) adicionada com sucesso à tabela '${table}'`,
            },
          ],
        };
      }

      case "execute_ddl": {
        const { sql } = args as { sql: string };
        
        // Validações de segurança
        const upperSql = sql.trim().toUpperCase();
        
        // Bloquear comandos perigosos
        const dangerousCommands = ['DROP TABLE', 'DROP DATABASE', 'DROP INDEX', 'TRUNCATE', 'DELETE FROM'];
        const hasDangerousCommand = dangerousCommands.some(cmd => upperSql.includes(cmd));
        
        if (hasDangerousCommand) {
          throw new Error("Comandos DROP, TRUNCATE e DELETE não são permitidos nesta ferramenta");
        }
        
        // Permitir apenas comandos DDL seguros
        const allowedStarts = ['ALTER TABLE', 'CREATE INDEX', 'CREATE UNIQUE INDEX', 'ADD CONSTRAINT'];
        const isAllowed = allowedStarts.some(start => upperSql.startsWith(start));
        
        if (!isAllowed) {
          throw new Error("Apenas comandos ALTER TABLE, CREATE INDEX e ADD CONSTRAINT são permitidos");
        }

        await turso.execute(sql);

        return {
          content: [
            {
              type: "text",
              text: `✅ Comando DDL executado com sucesso:\n${sql}`,
            },
          ],
        };
      }

      case "create_index": {
        const { name, table, column, unique = false } = args as {
          name: string;
          table: string;
          column: string;
          unique?: boolean;
        };

        const sql = unique 
          ? `CREATE UNIQUE INDEX ${name} ON ${table} (${column})`
          : `CREATE INDEX ${name} ON ${table} (${column})`;

        await turso.execute(sql);

        return {
          content: [
            {
              type: "text",
              text: `✅ Índice '${name}' criado com sucesso na tabela '${table}' coluna '${column}'${unique ? ' (único)' : ''}`,
            },
          ],
        };
      }

      case "add_constraint": {
        const { 
          table, 
          constraint_name, 
          constraint_type, 
          columns, 
          referenced_table, 
          referenced_columns, 
          check_expression 
        } = args as {
          table: string;
          constraint_name: string;
          constraint_type: string;
          columns: string[];
          referenced_table?: string;
          referenced_columns?: string[];
          check_expression?: string;
        };

        let sql = `ALTER TABLE ${table} ADD CONSTRAINT ${constraint_name}`;

        switch (constraint_type) {
          case 'FOREIGN KEY':
            if (!referenced_table || !referenced_columns) {
              throw new Error("Para FOREIGN KEY, é necessário especificar referenced_table e referenced_columns");
            }
            sql += ` FOREIGN KEY (${columns.join(', ')}) REFERENCES ${referenced_table} (${referenced_columns.join(', ')})`;
            break;
            
          case 'CHECK':
            if (!check_expression) {
              throw new Error("Para CHECK constraint, é necessário especificar check_expression");
            }
            sql += ` CHECK (${check_expression})`;
            break;
            
          case 'UNIQUE':
            sql += ` UNIQUE (${columns.join(', ')})`;
            break;
            
          default:
            throw new Error(`Tipo de constraint não suportado: ${constraint_type}`);
        }

        await turso.execute(sql);

        return {
          content: [
            {
              type: "text",
              text: `✅ Constraint '${constraint_name}' (${constraint_type}) adicionada com sucesso à tabela '${table}'`,
            },
          ],
        };
      }

      case "begin_transaction": {
        await turso.execute("BEGIN TRANSACTION");
        
        return {
          content: [
            {
              type: "text",
              text: "✅ Transação iniciada",
            },
          ],
        };
      }

      case "commit_transaction": {
        await turso.execute("COMMIT");
        
        return {
          content: [
            {
              type: "text",
              text: "✅ Transação confirmada (commit)",
            },
          ],
        };
      }

      case "rollback_transaction": {
        await turso.execute("ROLLBACK");
        
        return {
          content: [
            {
              type: "text",
              text: "✅ Transação cancelada (rollback)",
            },
          ],
        };
      }

      default:
        throw new Error(`Ferramenta desconhecida: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [
        {
          type: "text",
          text: `❌ Erro ao executar '${name}': ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Iniciar servidor
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ MCP Turso Rachas rodando!");
}

main().catch((error) => {
  console.error("❌ Erro fatal:", error);
  process.exit(1);
});
